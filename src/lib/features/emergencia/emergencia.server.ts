import type { Db } from '#lib/server/db/index.js';
import {
	barrios,
	estadosNovedad,
	formularios,
	gruposWhatsapp,
	lugarCompromisos,
	lugares,
	novedades,
	organizaciones,
	refugios,
	situacionOficial,
	tiposOrganizacion,
	tiposTarea,
	zonas
} from '#lib/server/db/schema.js';
import {
	armarLinkMaps,
	coordenadasEnParaguay,
	extraerCoordenadasMaps,
	validarTextoPublico
} from '#lib/shared/coordenadas.js';
import { evento } from '#lib/shared/server/auditoria.server.js';
import { hashToken } from '#lib/shared/server/tokens.server.js';
import { puede } from '#lib/features/permisos/permisos.js';
import { fail } from '@sveltejs/kit';
import { asc, count, desc, eq } from 'drizzle-orm';

const CACHE_TTL_SEG = 90;
const CACHE_PATH = '/__edge_cache/kuarahy-mapa-publico-v1';

/** Caché corta en memoria del isolate como respaldo cuando Cache API no está activa (dev). */
let memoriaCache: { expira: number; payload: DatosPublicosEmergencia } | null = null;

function obtenerEdgeCache(): Cache | null {
	const storage = globalThis.caches as unknown as { default?: Cache } | undefined;
	return storage?.default ?? null;
}

export async function invalidarCachePublico(origen: string) {
	memoriaCache = null;
	const edge = obtenerEdgeCache();
	if (!edge) return;
	try {
		await edge.delete(new URL(CACHE_PATH, origen).toString());
	} catch {
		// En entornos sin Cache API ignoramos silenciosamente.
	}
}

export interface NovedadPublica {
	id: number;
	lugarId: string;
	estadoK: string;
	texto: string;
	creado: string;
}

export interface LugarPublico {
	id: string;
	nombre: string;
	tipoK: string;
	estado: 'activo' | 'cerrado';
	zonaK: string | null;
	barrioId: number | null;
	barrioOtro: string | null;
	direccion: string | null;
	mapaUrl: string | null;
	lat: number | null;
	lng: number | null;
	queNecesitan: string | null;
	horario: string | null;
	quienes: string | null;
	fuente: string | null;
	verificado: boolean;
	creado: string;
	actualizado: string;
	voyAIr: number;
	novedades: NovedadPublica[];
}

/**
 * Carga todos los datos públicos del mapa y listados SIN exponer ningún campo
 * marcado como SENSIBLE (teléfonos de lugares, organizaciones, refugios ni
 * enlaces directos a grupos de WhatsApp). Se cachea en el borde (1,5 min).
 */
export async function cargarEmergenciaPublica(db: Db, origen: string) {
	const claveUrl = new URL(CACHE_PATH, origen).toString();
	const edge = obtenerEdgeCache();

	if (edge) {
		try {
			const hit = await edge.match(claveUrl);
			if (hit) {
				return (await hit.json()) as DatosPublicosEmergencia;
			}
		} catch {
			// Si falla la lectura del caché, seguimos a D1.
		}
	} else if (memoriaCache && memoriaCache.expira > Date.now()) {
		return memoriaCache.payload;
	}

	const [
		listaZonas,
		listaBarrios,
		listaTiposTarea,
		listaTiposOrg,
		listaEstadosNovedad,
		listaLugares,
		listaNovedades,
		conteoCompromisos,
		listaOrgs,
		listaRefugios,
		listaGrupos,
		listaFormularios,
		[oficial]
	] = await Promise.all([
		db.select().from(zonas).orderBy(asc(zonas.grupo), asc(zonas.nombre)),
		db
			.select({
				id: barrios.id,
				nombre: barrios.nombre,
				zonaK: barrios.zonaK,
				lat: barrios.lat,
				lng: barrios.lng,
				poligono: barrios.poligono
			})
			.from(barrios)
			.orderBy(asc(barrios.nombre)),
		db.select().from(tiposTarea),
		db.select().from(tiposOrganizacion),
		db.select().from(estadosNovedad),
		// IMPORTANTE: nunca seleccionamos `lugares.contacto` en lecturas públicas.
		db
			.select({
				id: lugares.id,
				nombre: lugares.nombre,
				tipoK: lugares.tipoK,
				estado: lugares.estado,
				zonaK: lugares.zonaK,
				barrioId: lugares.barrioId,
				barrioOtro: lugares.barrioOtro,
				direccion: lugares.direccion,
				mapaUrl: lugares.mapaUrl,
				lat: lugares.lat,
				lng: lugares.lng,
				queNecesitan: lugares.queNecesitan,
				horario: lugares.horario,
				quienes: lugares.quienes,
				fuente: lugares.fuente,
				verificado: lugares.verificado,
				creado: lugares.creado,
				actualizado: lugares.actualizado
			})
			.from(lugares)
			.where(eq(lugares.oculto, false))
			.orderBy(desc(lugares.actualizado)),
		db
			.select({
				id: novedades.id,
				lugarId: novedades.lugarId,
				estadoK: novedades.estadoK,
				texto: novedades.texto,
				creado: novedades.creado
			})
			.from(novedades)
			.orderBy(desc(novedades.creado)),
		db
			.select({
				lugarId: lugarCompromisos.lugarId,
				total: count()
			})
			.from(lugarCompromisos)
			.groupBy(lugarCompromisos.lugarId),
		// IMPORTANTE: nunca seleccionamos `organizaciones.contacto` en lecturas públicas.
		db
			.select({
				id: organizaciones.id,
				nombre: organizaciones.nombre,
				tipoK: organizaciones.tipoK,
				zonaK: organizaciones.zonaK,
				barrioId: organizaciones.barrioId,
				barrioOtro: organizaciones.barrioOtro,
				queHacen: organizaciones.queHacen,
				redes: organizaciones.redes,
				verificado: organizaciones.verificado,
				creado: organizaciones.creado
			})
			.from(organizaciones)
			.where(eq(organizaciones.oculto, false))
			.orderBy(desc(organizaciones.verificado), asc(organizaciones.nombre)),
		// IMPORTANTE: nunca seleccionamos `refugios.contacto` en lecturas públicas.
		db
			.select({
				id: refugios.id,
				nombre: refugios.nombre,
				grupo: refugios.grupo,
				sector: refugios.sector,
				propietario: refugios.propietario,
				familias: refugios.familias,
				mapaUrl: refugios.mapaUrl,
				lat: refugios.lat,
				lng: refugios.lng
			})
			.from(refugios)
			.orderBy(asc(refugios.grupo), asc(refugios.nombre)),
		// IMPORTANTE: nunca seleccionamos `gruposWhatsapp.link` (marcado SENSIBLE).
		db
			.select({
				id: gruposWhatsapp.id,
				zonaK: gruposWhatsapp.zonaK,
				categoria: gruposWhatsapp.categoria,
				nombre: gruposWhatsapp.nombre,
				descripcion: gruposWhatsapp.descripcion,
				fuente: gruposWhatsapp.fuente
			})
			.from(gruposWhatsapp)
			.where(eq(gruposWhatsapp.oculto, false)),
		db
			.select({
				id: formularios.id,
				nombre: formularios.nombre,
				descripcion: formularios.descripcion,
				link: formularios.link,
				fuente: formularios.fuente
			})
			.from(formularios)
			.where(eq(formularios.oculto, false)),
		db.select().from(situacionOficial).where(eq(situacionOficial.id, 1)).limit(1)
	]);

	const novedadesPorLugar = new Map<string, NovedadPublica[]>();
	for (const n of listaNovedades) {
		const arr = novedadesPorLugar.get(n.lugarId);
		if (arr) arr.push(n);
		else novedadesPorLugar.set(n.lugarId, [n]);
	}

	const voyPorLugar = new Map(conteoCompromisos.map((c) => [c.lugarId, c.total]));
	let totalVoyAIr = 0;
	for (const c of conteoCompromisos) totalVoyAIr += c.total;

	const lugaresCompletos: LugarPublico[] = listaLugares.map((l) => ({
		...l,
		voyAIr: voyPorLugar.get(l.id) ?? 0,
		novedades: novedadesPorLugar.get(l.id) ?? []
	}));

	const payload = {
		generadoEn: new Date().toISOString(),
		situacionOficial: oficial ?? null,
		zonas: listaZonas,
		barrios: listaBarrios,
		tiposTarea: listaTiposTarea,
		tiposOrganizacion: listaTiposOrg,
		estadosNovedad: listaEstadosNovedad,
		lugares: lugaresCompletos,
		organizaciones: listaOrgs,
		refugios: listaRefugios,
		gruposWhatsapp: listaGrupos,
		formularios: listaFormularios,
		totalVoyAIr
	};

	if (edge) {
		try {
			const resp = new Response(JSON.stringify(payload), {
				headers: {
					'content-type': 'application/json; charset=utf-8',
					'cache-control': `public, max-age=${CACHE_TTL_SEG}, s-maxage=${CACHE_TTL_SEG}, stale-while-revalidate=120`
				}
			});
			await edge.put(claveUrl, resp);
		} catch {
			// Ignorar si el runtime local bloquea Cache API.
		}
	} else {
		memoriaCache = { expira: Date.now() + 45_000, payload };
	}

	return payload;
}

export type DatosPublicosEmergencia = {
	generadoEn: string;
	situacionOficial: {
		id: number;
		familias: number;
		refugios: number;
		fecha: string;
		fuente: string;
	} | null;
	zonas: {
		k: string;
		nombre: string;
		grupo: string;
		lat: number | null;
		lng: number | null;
		zoom: number | null;
	}[];
	barrios: {
		id: number;
		nombre: string;
		zonaK: string;
		lat: number | null;
		lng: number | null;
		poligono: string | null;
	}[];
	tiposTarea: { k: string; nombre: string }[];
	tiposOrganizacion: { k: string; nombre: string }[];
	estadosNovedad: { k: string; nombre: string }[];
	lugares: LugarPublico[];
	organizaciones: {
		id: string;
		nombre: string;
		tipoK: string;
		zonaK: string | null;
		barrioId: number | null;
		barrioOtro: string | null;
		queHacen: string | null;
		redes: string | null;
		verificado: boolean;
		creado: string;
	}[];
	refugios: {
		id: string;
		nombre: string;
		grupo: string;
		sector: string | null;
		propietario: string | null;
		familias: number | null;
		mapaUrl: string | null;
		lat: number | null;
		lng: number | null;
	}[];
	gruposWhatsapp: {
		zonaK: string | null;
		categoria: string | null;
		id: string;
		nombre: string;
		descripcion: string | null;
		fuente: string | null;
	}[];
	formularios: {
		id: string;
		nombre: string;
		descripcion: string | null;
		link: string;
		fuente: string | null;
	}[];
	totalVoyAIr: number;
};

/* ---------- Acciones públicas sobre lugares ---------- */

function slugLugar(nombre: string): string {
	const base = nombre
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, 56);
	const sufijo = crypto.randomUUID().slice(0, 6);
	return `${base || 'lugar'}-${sufijo}`;
}

export async function registrarVoyAIr(
	locals: App.Locals,
	form: FormData,
	huellaCliente: string,
	origen: string
) {
	const lugarId = String(form.get('lugarId') ?? '').trim();
	if (!lugarId) return fail(400, { accion: 'voyAIr', error: 'Falta indicar el lugar.' });

	const db = locals.db;
	const [lugar] = await db
		.select({ id: lugares.id, oculto: lugares.oculto })
		.from(lugares)
		.where(eq(lugares.id, lugarId))
		.limit(1);
	if (!lugar || lugar.oculto) {
		return fail(404, { accion: 'voyAIr', error: 'Ese lugar ya no está disponible.' });
	}

	const dia = new Date().toISOString().slice(0, 10);
	const clave = await hashToken(`${lugarId}:${huellaCliente}:${dia}`);

	await db.insert(lugarCompromisos).values({ lugarId, clave }).onConflictDoNothing();
	await invalidarCachePublico(origen);

	return { accion: 'voyAIr', ok: true, lugarId };
}

export async function registrarSigueIgual(locals: App.Locals, form: FormData, origen: string) {
	const lugarId = String(form.get('lugarId') ?? '').trim();
	if (!lugarId) return fail(400, { accion: 'sigueIgual', error: 'Falta indicar el lugar.' });

	const db = locals.db;
	const [lugar] = await db
		.select({ id: lugares.id, oculto: lugares.oculto })
		.from(lugares)
		.where(eq(lugares.id, lugarId))
		.limit(1);
	if (!lugar || lugar.oculto) {
		return fail(404, { accion: 'sigueIgual', error: 'Ese lugar ya no está disponible.' });
	}

	const [estadoSigue] = await db
		.select({ k: estadosNovedad.k })
		.from(estadosNovedad)
		.where(eq(estadosNovedad.k, 'sigue'))
		.limit(1);
	const estadoK = estadoSigue ? 'sigue' : 'novedad';
	const ahoraIso = new Date().toISOString();

	await db.batch([
		db.insert(novedades).values({
			lugarId,
			estadoK,
			texto: 'Confirmado por la comunidad: siguen necesitando voluntarios en este punto.',
			creado: ahoraIso
		}),
		db.update(lugares).set({ actualizado: ahoraIso }).where(eq(lugares.id, lugarId)),
		evento(db, locals, {
			objeto: 'novedad',
			registroId: lugarId,
			accion: 'lugar.sigue_igual'
		})
	]);

	await invalidarCachePublico(origen);
	return { accion: 'sigueIgual', ok: true, lugarId };
}

export async function registrarNovedad(locals: App.Locals, form: FormData, origen: string) {
	const lugarId = String(form.get('lugarId') ?? '').trim();
	const estadoK = String(form.get('estadoK') ?? 'novedad').trim();
	const textoRaw = String(form.get('texto') ?? '').trim();
	const fuenteRaw = String(form.get('fuente') ?? '').trim();

	if (!lugarId) return fail(400, { accion: 'contarNovedad', error: 'Falta indicar el lugar.' });
	if (textoRaw.length < 6) {
		return fail(400, {
			accion: 'contarNovedad',
			error: 'Contanos en una frase corta qué cambió o cómo está el lugar.'
		});
	}
	if (textoRaw.length > 600) {
		return fail(400, {
			accion: 'contarNovedad',
			error: 'El mensaje es muy largo (máximo 600 caracteres).'
		});
	}

	const bloqueo = validarTextoPublico(`${textoRaw} ${fuenteRaw}`);
	if (bloqueo) return fail(400, { accion: 'contarNovedad', error: bloqueo });

	const db = locals.db;
	const [[lugar], [estadoValido]] = await Promise.all([
		db
			.select({ id: lugares.id, zonaK: lugares.zonaK, oculto: lugares.oculto })
			.from(lugares)
			.where(eq(lugares.id, lugarId))
			.limit(1),
		db.select({ k: estadosNovedad.k }).from(estadosNovedad).where(eq(estadosNovedad.k, estadoK)).limit(1)
	]);

	if (!lugar || lugar.oculto) {
		return fail(404, { accion: 'contarNovedad', error: 'Ese lugar ya no está disponible.' });
	}
	if (!estadoValido) {
		return fail(400, { accion: 'contarNovedad', error: 'Elegí un estado válido para la novedad.' });
	}

	const textoFinal = fuenteRaw ? `${textoRaw} · Fuente: ${fuenteRaw}` : textoRaw;
	const ahoraIso = new Date().toISOString();
	const esCoordinador = puede(locals.accesos, 'lugares.editar', {
		zonaK: lugar.zonaK
	});

	const nuevoEstadoLugar =
		esCoordinador && estadoK === 'cerrado'
			? ('cerrado' as const)
			: esCoordinador && (estadoK === 'reabre' || estadoK === 'necesita')
				? ('activo' as const)
				: undefined;

	await db.batch([
		db.insert(novedades).values({
			lugarId,
			estadoK,
			texto: textoFinal,
			creado: ahoraIso
		}),
		db
			.update(lugares)
			.set({
				actualizado: ahoraIso,
				...(nuevoEstadoLugar ? { estado: nuevoEstadoLugar } : {})
			})
			.where(eq(lugares.id, lugarId)),
		evento(db, locals, {
			objeto: 'novedad',
			registroId: lugarId,
			accion: 'novedad.crear',
			datos: { estadoK, fuente: fuenteRaw || null }
		})
	]);

	await invalidarCachePublico(origen);
	return { accion: 'contarNovedad', ok: true, lugarId };
}

export async function crearLugarPublico(locals: App.Locals, form: FormData, origen: string) {
	const nombre = String(form.get('nombre') ?? '').trim();
	const tipoK = String(form.get('tipoK') ?? '').trim();
	const zonaK = String(form.get('zonaK') ?? '').trim();
	const barrioIdRaw = String(form.get('barrioId') ?? '').trim();
	const barrioOtro = String(form.get('barrioOtro') ?? '').trim() || null;
	const direccion = String(form.get('direccion') ?? '').trim() || null;
	const mapaUrlInput = String(form.get('mapaUrl') ?? '').trim() || null;
	const latRaw = String(form.get('lat') ?? '').trim();
	const lngRaw = String(form.get('lng') ?? '').trim();
	const queNecesitan = String(form.get('queNecesitan') ?? '').trim();
	const horario = String(form.get('horario') ?? '').trim() || null;
	const quienes = String(form.get('quienes') ?? '').trim() || null;
	const contacto = String(form.get('contacto') ?? '').trim() || null;
	const tipoFuente = String(form.get('tipoFuente') ?? '').trim();
	const detalleFuente = String(form.get('fuente') ?? '').trim();

	if (nombre.length < 3 || nombre.length > 140) {
		return fail(400, { accion: 'cargarLugar', error: 'Escribí el nombre del lugar (entre 3 y 140 letras).' });
	}
	if (!tipoK) {
		return fail(400, { accion: 'cargarLugar', error: 'Elegí qué tipo de tarea hace falta.' });
	}
	if (!zonaK) {
		return fail(400, { accion: 'cargarLugar', error: 'Elegí la ciudad o zona.' });
	}
	if (queNecesitan.length < 10) {
		return fail(400, {
			accion: 'cargarLugar',
			error: 'Contanos brevemente qué manos o tareas necesitan en el lugar.'
		});
	}

	const fuenteCompuesta = [tipoFuente, detalleFuente].filter(Boolean).join(' · ');
	if (fuenteCompuesta.length < 3) {
		return fail(400, {
			accion: 'cargarLugar',
			error: 'Indicá la fuente del dato (por ejemplo: estoy ahí, organización, vecino o prensa).'
		});
	}

	const bloqueo = validarTextoPublico(
		[nombre, direccion, queNecesitan, horario, quienes, fuenteCompuesta].filter(Boolean).join(' ')
	);
	if (bloqueo) return fail(400, { accion: 'cargarLugar', error: bloqueo });

	let lat: number | null = latRaw ? Number(latRaw) : null;
	let lng: number | null = lngRaw ? Number(lngRaw) : null;
	if (lat !== null && lng !== null && !coordenadasEnParaguay(lat, lng)) {
		return fail(400, {
			accion: 'cargarLugar',
			error: 'El pin elegido cae fuera de Paraguay. Revisá la ubicación en el mapa.'
		});
	}

	if ((lat === null || lng === null) && mapaUrlInput) {
		const extraidas = extraerCoordenadasMaps(mapaUrlInput);
		if (extraidas) {
			lat = extraidas.lat;
			lng = extraidas.lng;
		}
	}

	const mapaUrl = mapaUrlInput ?? (lat !== null && lng !== null ? armarLinkMaps(lat, lng) : null);

	const db = locals.db;
	const [[zonaOk], [tareaOk]] = await Promise.all([
		db.select({ k: zonas.k }).from(zonas).where(eq(zonas.k, zonaK)).limit(1),
		db.select({ k: tiposTarea.k }).from(tiposTarea).where(eq(tiposTarea.k, tipoK)).limit(1)
	]);
	if (!zonaOk) return fail(400, { accion: 'cargarLugar', error: 'La zona elegida no existe.' });
	if (!tareaOk) return fail(400, { accion: 'cargarLugar', error: 'El tipo de tarea no existe.' });

	let barrioId: number | null = null;
	if (barrioIdRaw) {
		const parsed = Number(barrioIdRaw);
		if (Number.isInteger(parsed)) {
			const [b] = await db.select({ id: barrios.id }).from(barrios).where(eq(barrios.id, parsed)).limit(1);
			if (b) barrioId = b.id;
		}
	}

	const id = slugLugar(nombre);
	const ahoraIso = new Date().toISOString();
	const verificado = puede(locals.accesos, 'lugares.editar', { zonaK });

	await db.batch([
		db.insert(lugares).values({
			id,
			nombre,
			tipoK,
			estado: 'activo',
			zonaK,
			barrioId,
			barrioOtro: barrioId ? null : barrioOtro,
			direccion,
			mapaUrl,
			lat,
			lng,
			queNecesitan,
			horario,
			contacto,
			quienes,
			fuente: fuenteCompuesta,
			verificado,
			oculto: false,
			creado: ahoraIso,
			actualizado: ahoraIso
		}),
		db.insert(novedades).values({
			lugarId: id,
			estadoK: 'necesita',
			texto: `${queNecesitan} · Fuente: ${fuenteCompuesta}`,
			creado: ahoraIso
		}),
		evento(db, locals, {
			objeto: 'lugar',
			registroId: id,
			accion: 'lugar.crear',
			datos: { nombre, zonaK, tipoK, verificado, fuente: fuenteCompuesta }
		})
	]);

	await invalidarCachePublico(origen);
	return { accion: 'cargarLugar', ok: true, lugarId: id };
}

export async function crearOrganizacionPublica(locals: App.Locals, form: FormData, origen: string) {
	const nombre = String(form.get('nombre') ?? '').trim();
	const tipoK = String(form.get('tipoK') ?? '').trim();
	const zonaK = String(form.get('zonaK') ?? '').trim() || null;
	const barrioOtro = String(form.get('barrioOtro') ?? '').trim() || null;
	const queHacen = String(form.get('queHacen') ?? '').trim();
	const contacto = String(form.get('contacto') ?? '').trim() || null;
	const redes = String(form.get('redes') ?? '').trim() || null;

	if (nombre.length < 3) {
		return fail(400, { accion: 'cargarOrg', error: 'Escribí el nombre de la organización o grupo.' });
	}
	if (!tipoK) {
		return fail(400, { accion: 'cargarOrg', error: 'Elegí el tipo de organización.' });
	}
	if (queHacen.length < 10) {
		return fail(400, { accion: 'cargarOrg', error: 'Contanos brevemente qué hacen y dónde.' });
	}

	const bloqueo = validarTextoPublico([nombre, queHacen, redes].filter(Boolean).join(' '));
	if (bloqueo) return fail(400, { accion: 'cargarOrg', error: bloqueo });

	const db = locals.db;
	const [tipoOk] = await db
		.select({ k: tiposOrganizacion.k })
		.from(tiposOrganizacion)
		.where(eq(tiposOrganizacion.k, tipoK))
		.limit(1);
	if (!tipoOk) return fail(400, { accion: 'cargarOrg', error: 'Tipo de organización inválido.' });

	if (zonaK) {
		const [z] = await db.select({ k: zonas.k }).from(zonas).where(eq(zonas.k, zonaK)).limit(1);
		if (!z) return fail(400, { accion: 'cargarOrg', error: 'Zona inválida.' });
	}

	const id = slugLugar(nombre);
	const verificado = zonaK ? puede(locals.accesos, 'lugares.editar', { zonaK }) : false;

	await db.batch([
		db.insert(organizaciones).values({
			id,
			nombre,
			tipoK,
			zonaK,
			barrioOtro,
			queHacen,
			contacto,
			redes,
			verificado,
			oculto: false
		}),
		evento(db, locals, {
			objeto: 'organizacion',
			registroId: id,
			accion: 'organizacion.crear',
			datos: { nombre, tipoK, zonaK, verificado }
		})
	]);

	await invalidarCachePublico(origen);
	return { accion: 'cargarOrg', ok: true };
}
