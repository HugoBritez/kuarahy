import { guardarSesion, nuevaSesion, accesoVoluntario } from './acceso.server.js';
import type { Cookies } from '@sveltejs/kit';
import { leerTransporte } from './transporte.js';
import {
	CATEGORIAS,
	esCategoria,
	puede,
	type Categoria
} from '#lib/features/permisos/permisos.js';
import { exigir } from '#lib/features/permisos/permisos.server.js';
import { gruposWhatsapp, lugares, voluntarios, zonas } from '#lib/server/db/schema.js';
import {
	categoriasPermitidas,
	condicionAlcance,
	zonasPermitidas
} from '#lib/shared/server/alcance.server.js';
import { evento } from '#lib/shared/server/auditoria.server.js';
import { fail } from '@sveltejs/kit';
import { and, asc, desc, eq, isNull, type SQL } from 'drizzle-orm';
import { esEstadoVoluntario } from './voluntarios';

/**
 * Inscripción pública con Google opcional: solo datos mínimos (nombre, teléfono,
 * ciudad/zona, 1 a 12 categorías y consentimiento explícito).
 */
export async function inscribirVoluntarioPublico(locals: App.Locals, form: FormData, cliente?: { cookies: Cookies; url: URL }) {
	const acceso = cliente && await accesoVoluntario(locals, cliente.cookies);
	if (acceso?.baja) return fail(403, { error: 'Tu inscripción está dada de baja. Consultá con coordinación.' });
	const condicion = acceso?.condicion;
	if (condicion) {
		const [actual] = await locals.db.select({ id: voluntarios.id }).from(voluntarios).where(condicion).limit(1);
		if (actual) return fail(409, { error: 'Ya tenés una inscripción. Abrí Ayudar → Mi perfil para gestionarla.' });
	}
	const nombre = String(form.get('nombre') ?? '').trim();
	const telefono = String(form.get('telefono') ?? '').trim();
	const zonaK = String(form.get('zonaK') ?? '').trim();
	const categoriasRaw = form.getAll('categorias').map((c) => String(c).trim());
	const disponibilidad = String(form.get('disponibilidad') ?? '').trim() || null;
	const tieneVehiculo = form.get('tieneVehiculo') === 'on' || form.get('tieneVehiculo') === '1';
	const lugarIdRaw = String(form.get('lugarId') ?? '').trim() || null;
	const consentimiento =
		form.get('consentimiento') === 'on' ||
		form.get('consentimiento') === 'true' ||
		form.get('consentimiento') === '1';

	if (nombre.length < 2 || nombre.length > 100) {
		return fail(400, {
			accion: 'inscribirVoluntario',
			error: 'Escribí tu nombre y apellido.'
		});
	}

	const soloDigitos = telefono.replace(/\D+/g, '');
	if (soloDigitos.length < 8 || soloDigitos.length > 15) {
		return fail(400, {
			accion: 'inscribirVoluntario',
			error: 'Ingresá un número de celular o WhatsApp válido (ej. 0981 123 456).'
		});
	}

	if (!zonaK) {
		return fail(400, {
			accion: 'inscribirVoluntario',
			error: 'Elegí la ciudad o zona donde podés ayudar.'
		});
	}

	const categoriasElegidas: Categoria[] = [
		...new Set(categoriasRaw.filter((c): c is Categoria => esCategoria(c)))
	];
	if (categoriasElegidas.length === 0) {
		return fail(400, {
			accion: 'inscribirVoluntario',
			error: 'Marcá al menos una categoría de trabajo donde podés dar una mano.'
		});
	}

	if (!consentimiento) {
		return fail(400, {
			accion: 'inscribirVoluntario',
			error: 'Necesitamos tu consentimiento para que coordinación pueda escribirte.'
		});
	}

	const db = locals.db;
	const [zonaValida] = await db.select({ k: zonas.k, lat: zonas.lat, lng: zonas.lng }).from(zonas).where(eq(zonas.k, zonaK)).limit(1);
	if (!zonaValida) {
		return fail(400, {
			accion: 'inscribirVoluntario',
			error: 'La ciudad o zona seleccionada no existe.'
		});
	}

	const transporte = tieneVehiculo ? leerTransporte(form, zonaValida) : null;
	if (transporte?.error) {
		return fail(400, { accion: 'inscribirVoluntario', error: transporte.error, transporte: true });
	}

	let lugarId: string | null = null;
	if (lugarIdRaw) {
		const [l] = await db
			.select({ id: lugares.id })
			.from(lugares)
			.where(eq(lugares.id, lugarIdRaw))
			.limit(1);
		if (l) lugarId = l.id;
	}

	const grupoId = String(form.get('grupoId') ?? '').trim() || null;
	if (grupoId) {
		const [grupo] = await db.select({ zonaK: gruposWhatsapp.zonaK, categoria: gruposWhatsapp.categoria }).from(gruposWhatsapp)
			.where(and(eq(gruposWhatsapp.id, grupoId), eq(gruposWhatsapp.oculto, false))).limit(1);
		if (grupo && ((grupo.zonaK && grupo.zonaK !== zonaK) ||
			(grupo.categoria && grupo.categoria !== categoriasElegidas[0]))) {
			return fail(400, { error: 'La ciudad o el área del equipo cambió. Volvé a elegirlo.' });
		}
		if (!grupo) return fail(400, { error: 'Este equipo ya no está disponible.' });
	}
	const sesion = cliente && !locals.usuario ? await nuevaSesion() : null;
	const id = crypto.randomUUID();
	const categoriaPrincipal = categoriasElegidas[0]!;

	await db.batch([
		db.insert(voluntarios).values({
			id,
			nombre,
			telefono,
			zonaK,
			categoria: categoriaPrincipal,
			categorias: categoriasElegidas,
			disponibilidad,
			tieneVehiculo,
			...transporte?.datos,
			...sesion?.campos,
			usuarioId: locals.usuario?.id ?? null,
			lugarId,
			grupoId,
			consentimiento: true,
			estado: 'pendiente'
		}),
		evento(db, locals, {
			objeto: 'voluntario',
			registroId: id,
			accion: 'voluntario.inscribir',
			datos: {
				zonaK,
				categoria: categoriaPrincipal,
				categorias: categoriasElegidas,
				tieneVehiculo
			}
		})
	]);

	if (cliente && sesion) guardarSesion(cliente.cookies, cliente.url, sesion.token);
	return {
		accion: 'inscribirVoluntario',
		ok: true,
		categoriaEtiqueta: CATEGORIAS[categoriaPrincipal]
	};
}

/* ---------- Panel interno de coordinación de voluntarios ---------- */

export async function cargarVoluntariosPanel(locals: App.Locals, url: URL) {
	exigir(locals, 'voluntarios.ver');
	const db = locals.db;

	const filtroZona = url.searchParams.get('zona') ?? '';
	const filtroCategoria = url.searchParams.get('categoria') ?? '';
	const filtroEstado = url.searchParams.get('estado') ?? '';
	const soloVehiculo = url.searchParams.get('vehiculo') === '1';

	const condiciones: SQL[] = [];
	const alcanceSql = condicionAlcance(
		locals.accesos,
		'voluntarios.ver',
		voluntarios.zonaK,
		voluntarios.categoria
	);
	if (alcanceSql) condiciones.push(alcanceSql);
	if (filtroZona) condiciones.push(eq(voluntarios.zonaK, filtroZona));
	if (filtroCategoria && esCategoria(filtroCategoria)) {
		condiciones.push(eq(voluntarios.categoria, filtroCategoria));
	}
	if (filtroEstado && esEstadoVoluntario(filtroEstado)) {
		condiciones.push(eq(voluntarios.estado, filtroEstado));
	}
	if (soloVehiculo) condiciones.push(eq(voluntarios.tieneVehiculo, true));

	const [filas, todasZonas] = await Promise.all([
		db
			.select({
				id: voluntarios.id,
				nombre: voluntarios.nombre,
				telefono: voluntarios.telefono,
				zonaK: voluntarios.zonaK,
				categoria: voluntarios.categoria,
				categorias: voluntarios.categorias,
				disponibilidad: voluntarios.disponibilidad,
				tieneVehiculo: voluntarios.tieneVehiculo,
				conductor: voluntarios.conductor,
				licencia: voluntarios.licencia,
				vencimientoLicencia: voluntarios.vencimientoLicencia,
				licenciaDeclarada: voluntarios.licenciaDeclarada,
				chapa: voluntarios.chapa,
				radioKm: voluntarios.radioKm,
				origenRadio: voluntarios.origenRadio,
				radioLat: voluntarios.radioLat,
				radioLng: voluntarios.radioLng,
				lugarId: voluntarios.lugarId,
				lugarNombre: lugares.nombre,
				grupoId: voluntarios.grupoId,
				grupoNombre: gruposWhatsapp.nombre,
				grupoZona: gruposWhatsapp.zonaK,
				grupoArea: gruposWhatsapp.categoria,
				grupoLink: gruposWhatsapp.link,
				grupoOculto: gruposWhatsapp.oculto,
				estado: voluntarios.estado,
				notas: voluntarios.notas,
				creado: voluntarios.creado
			})
			.from(voluntarios)
			.leftJoin(lugares, eq(lugares.id, voluntarios.lugarId))
			.leftJoin(gruposWhatsapp, eq(gruposWhatsapp.id, voluntarios.grupoId))
			.where(condiciones.length ? and(...condiciones) : undefined)
			.orderBy(desc(voluntarios.creado))
			.limit(200),
		db.select({ k: zonas.k, nombre: zonas.nombre, grupo: zonas.grupo }).from(zonas).orderBy(asc(zonas.grupo), asc(zonas.nombre))
	]);

	let leyoTelefonos = 0;
	const items = filas.map((v) => {
		const alcanceFila = { zonaK: v.zonaK, categoria: v.categoria };
		const puedeTelefono = puede(locals.accesos, 'voluntarios.ver_contactos', alcanceFila);
		const puedeEditar = puede(locals.accesos, 'voluntarios.editar', alcanceFila);
		if (puedeTelefono) leyoTelefonos += 1;
		return {
			id: v.id,
			nombre: v.nombre,
			telefono: puedeTelefono ? v.telefono : null,
			zonaK: v.zonaK,
			categoria: v.categoria,
			categorias: v.categorias,
			disponibilidad: v.disponibilidad,
			tieneVehiculo: v.tieneVehiculo,
			transporte: puedeTelefono && v.tieneVehiculo && v.conductor ? {
				conductor: v.conductor,
				licencia: v.licencia,
				vencimientoLicencia: v.vencimientoLicencia,
				licenciaDeclarada: v.licenciaDeclarada,
				chapa: v.chapa,
				radioKm: v.radioKm,
				origenRadio: v.origenRadio,
				radioLat: v.radioLat,
				radioLng: v.radioLng,
			} : null,
			lugarNombre: v.lugarNombre,
			grupoId: v.grupoId,
			grupoNombre: v.grupoNombre,
			invitacion: puedeTelefono && v.estado !== 'baja' && !v.grupoOculto &&
				v.grupoZona === v.zonaK && esCategoria(v.grupoArea) && v.grupoArea === v.categoria &&
				puede(locals.accesos, 'grupos.editar', alcanceFila) &&
				v.grupoLink?.startsWith('https://chat.whatsapp.com/') ? v.grupoLink : null,
			estado: v.estado,
			notas: v.notas,
			creado: v.creado,
			puedeTelefono,
			puedeEditar
		};
	});

	// Regla de privacidad: cada lectura de teléfonos de voluntarios queda auditada.
	if (leyoTelefonos > 0) {
		await evento(db, locals, {
			objeto: 'voluntario',
			accion: 'voluntario.ver_contactos',
			datos: { cantidad: leyoTelefonos, filtroZona: filtroZona || null, filtroCategoria: filtroCategoria || null }
		});
	}

	const zPerm = zonasPermitidas(locals.accesos, 'voluntarios.ver');
	const cPerm = categoriasPermitidas(locals.accesos, 'voluntarios.ver');

	return {
		voluntarios: items,
		zonasDisponibles:
			zPerm === 'todas' ? todasZonas : todasZonas.filter((z) => zPerm.includes(z.k)),
		categoriasDisponibles:
			cPerm === 'todas'
				? (Object.keys(CATEGORIAS) as Categoria[])
				: (Object.keys(CATEGORIAS) as Categoria[]).filter((c) => cPerm.includes(c)),
		filtros: {
			zona: filtroZona,
			categoria: filtroCategoria,
			estado: filtroEstado,
			vehiculo: soloVehiculo
		}
	};
}

export type DatosVoluntariosPanel = Awaited<ReturnType<typeof cargarVoluntariosPanel>>;

export async function actualizarVoluntarioPanel(locals: App.Locals, form: FormData) {
	const id = String(form.get('id') ?? '').trim();
	const estado = String(form.get('estado') ?? '').trim();
	const notas = String(form.get('notas') ?? '').trim() || null;

	if (!id || !esEstadoVoluntario(estado)) {
		return fail(400, { accion: 'actualizar', error: 'Datos inválidos.' });
	}

	const db = locals.db;
	const [actual] = await db
		.select({
			id: voluntarios.id,
			zonaK: voluntarios.zonaK,
			categoria: voluntarios.categoria,
			grupoId: voluntarios.grupoId,
			estado: voluntarios.estado
		})
		.from(voluntarios)
		.where(eq(voluntarios.id, id))
		.limit(1);

	if (!actual) return fail(404, { accion: 'actualizar', error: 'Voluntario no encontrado.' });

	// Verifica alcance exacto (zona + categoría) en el servidor.
	exigir(locals, 'voluntarios.editar', {
		zonaK: actual.zonaK,
		categoria: actual.categoria
	});

	if ((form.get('grupoId') || null) !== actual.grupoId)
		return fail(409, { error: 'El equipo cambió. Actualizá la lista.' });
	if (estado === 'activo' && !actual.grupoId)
		return fail(400, { error: 'La persona todavía no eligió equipo.' });
	const [cambio] = await db
			.update(voluntarios)
			.set({
				estado, notas, actualizado: new Date().toISOString(),
				...(estado === 'baja' ? { sesionHash: null, sesionHasta: null } : {})
			})
			.where(and(eq(voluntarios.id, id), eq(voluntarios.categoria, actual.categoria),
				eq(voluntarios.zonaK, actual.zonaK), eq(voluntarios.estado, actual.estado),
				actual.grupoId ? eq(voluntarios.grupoId, actual.grupoId) : isNull(voluntarios.grupoId)))
			.returning({ id: voluntarios.id });
	if (!cambio) return fail(409, { error: 'La inscripción cambió. Actualizá la lista.' });
	await evento(db, locals, {
			objeto: 'voluntario',
			registroId: id,
			accion: 'voluntario.actualizar',
			datos: { grupoId: actual.grupoId, estadoAnterior: actual.estado, estadoNuevo: estado }
		});

	return { accion: 'actualizar', ok: true };
}
