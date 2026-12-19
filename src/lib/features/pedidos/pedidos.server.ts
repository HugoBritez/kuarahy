import {
	CATEGORIAS,
	esCategoria,
	puede,
	type Categoria
} from '#lib/features/permisos/permisos.js';
import { exigir } from '#lib/features/permisos/permisos.server.js';
import { auditoria, barrios, pedidosFamilia, usuarios, zonas } from '#lib/server/db/schema.js';
import {
	armarLinkMaps,
	coordenadasEnParaguay,
	extraerCoordenadasMaps
} from '#lib/shared/coordenadas.js';
import {
	categoriasPermitidas,
	condicionAlcance,
	zonasPermitidas
} from '#lib/shared/server/alcance.server.js';
import { evento } from '#lib/shared/server/auditoria.server.js';
import { fail } from '@sveltejs/kit';
import { and, asc, count, desc, eq, inArray, type SQL } from 'drizzle-orm';
import { esEstadoPedido, type EstadoPedido } from './pedidos';
import {
	filtroPedidosPorTareas,
	resumenTareasPorPedido,
	tareasAbiertasDelPedido
} from '#lib/features/tareas/tareas.server.js';

/**
 * Envío público de un pedido privado de familia. Nunca devuelve datos de otros
 * pedidos ni expone información en endpoints públicos.
 */
export async function crearPedidoFamiliaPublico(locals: App.Locals, form: FormData) {
	const zonaK = String(form.get('zonaK') ?? '').trim();
	const barrioIdRaw = String(form.get('barrioId') ?? '').trim();
	const barrioOtro = String(form.get('barrioOtro') ?? '').trim() || null;
	const categoria = String(form.get('categoria') ?? '').trim();
	const urgente = form.get('urgente') === 'on' || form.get('urgente') === '1';
	const nombreContacto = String(form.get('nombreContacto') ?? '').trim();
	const telefonoContacto = String(form.get('telefonoContacto') ?? '').trim();
	const cantidadRaw = String(form.get('cantidadPersonas') ?? '').trim();
	const direccion = String(form.get('direccion') ?? '').trim() || null;
	const mapaUrlInput = String(form.get('mapaUrl') ?? '').trim() || null;
	const latRaw = String(form.get('lat') ?? '').trim();
	const lngRaw = String(form.get('lng') ?? '').trim();
	const descripcion = String(form.get('descripcion') ?? '').trim();
	const fuente = String(form.get('fuente') ?? '').trim() || null;
	const consentimiento =
		form.get('consentimiento') === 'on' ||
		form.get('consentimiento') === 'true' ||
		form.get('consentimiento') === '1';

	if (!zonaK) {
		return fail(400, { accion: 'pedirAyudaFamilia', error: 'Elegí la ciudad o zona.' });
	}
	if (!esCategoria(categoria)) {
		return fail(400, {
			accion: 'pedirAyudaFamilia',
			error: 'Elegí el tipo principal de ayuda que necesita la familia.'
		});
	}
	if (nombreContacto.length < 2) {
		return fail(400, {
			accion: 'pedirAyudaFamilia',
			error: 'Indicá el nombre de una persona de contacto.'
		});
	}
	const digitos = telefonoContacto.replace(/\D+/g, '');
	if (digitos.length < 8 || digitos.length > 15) {
		return fail(400, {
			accion: 'pedirAyudaFamilia',
			error: 'Ingresá un teléfono de contacto válido para poder ubicar a la familia.'
		});
	}
	if (descripcion.length < 8) {
		return fail(400, {
			accion: 'pedirAyudaFamilia',
			error: 'Contanos brevemente qué necesita la familia y su situación.'
		});
	}
	if (!consentimiento) {
		return fail(400, {
			accion: 'pedirAyudaFamilia',
			error: 'Confirmá el permiso para enviar estos datos al equipo coordinador.'
		});
	}

	let lat: number | null = latRaw ? Number(latRaw) : null;
	let lng: number | null = lngRaw ? Number(lngRaw) : null;
	if (lat !== null && lng !== null && !coordenadasEnParaguay(lat, lng)) {
		return fail(400, {
			accion: 'pedirAyudaFamilia',
			error: 'El pin marcado cae fuera de Paraguay. Revisá la ubicación.'
		});
	}
	if ((lat === null || lng === null) && mapaUrlInput) {
		const extraidas = extraerCoordenadasMaps(mapaUrlInput);
		if (extraidas) {
			lat = extraidas.lat;
			lng = extraidas.lng;
		}
	}

	if (lat === null && lng === null && !direccion && !mapaUrlInput) {
		return fail(400, {
			accion: 'pedirAyudaFamilia',
			error: 'Marcá un pin en el mapa, usá el GPS, pegá un link de Maps o escribí la dirección/referencia.'
		});
	}

	const cantidadPersonas = cantidadRaw ? Math.max(1, Math.min(99, Number(cantidadRaw) || 1)) : null;
	const mapaUrl = mapaUrlInput ?? (lat !== null && lng !== null ? armarLinkMaps(lat, lng) : null);

	const db = locals.db;
	const [zonaOk] = await db.select({ k: zonas.k }).from(zonas).where(eq(zonas.k, zonaK)).limit(1);
	if (!zonaOk) {
		return fail(400, { accion: 'pedirAyudaFamilia', error: 'La ciudad o zona no existe.' });
	}

	let barrioId: number | null = null;
	if (barrioIdRaw) {
		const parsed = Number(barrioIdRaw);
		if (Number.isInteger(parsed)) {
			const [b] = await db.select({ id: barrios.id }).from(barrios).where(eq(barrios.id, parsed)).limit(1);
			if (b) barrioId = b.id;
		}
	}

	const id = crypto.randomUUID();
	const ahoraIso = new Date().toISOString();

	await db.batch([
		db.insert(pedidosFamilia).values({
			id,
			zonaK,
			barrioId,
			barrioOtro: barrioId ? null : barrioOtro,
			categoria,
			urgente,
			nombreContacto,
			telefonoContacto,
			cantidadPersonas,
			direccion,
			mapaUrl,
			lat,
			lng,
			descripcion,
			fuente,
			consentimiento: true,
			estado: 'nuevo',
			creado: ahoraIso,
			actualizado: ahoraIso
		}),
		// En auditoría no copiamos teléfono ni dirección exacta.
		evento(db, locals, {
			objeto: 'pedido_familia',
			registroId: id,
			accion: 'pedido.crear',
			datos: { zonaK, categoria, urgente, fuente }
		})
	]);

	return { accion: 'pedirAyudaFamilia', ok: true };
}

/* ---------- Panel interno de pedidos de familias ---------- */

export async function cargarPedidosPanel(locals: App.Locals, url: URL) {
	exigir(locals, 'pedidos.ver');
	const db = locals.db;

	const filtroEstado = url.searchParams.get('estado') ?? 'activos';
	const filtroZona = url.searchParams.get('zona') ?? '';
	const filtroCategoria = url.searchParams.get('categoria') ?? '';

	const condiciones: SQL[] = [];
	const alcanceSql = condicionAlcance(
		locals.accesos,
		'pedidos.ver',
		pedidosFamilia.zonaK,
		pedidosFamilia.categoria
	);
	if (alcanceSql) condiciones.push(alcanceSql);
	if (filtroZona) condiciones.push(eq(pedidosFamilia.zonaK, filtroZona));
	if (filtroCategoria && esCategoria(filtroCategoria)) {
		condiciones.push(eq(pedidosFamilia.categoria, filtroCategoria));
	}
	const pedido = url.searchParams.get('pedido');
	const filtroTareas = url.searchParams.get('tareas') ?? '';
	const tareasSql = filtroPedidosPorTareas(filtroTareas, pedidosFamilia.id);
	const filtroEstadoSql = esEstadoPedido(filtroEstado)
		? eq(pedidosFamilia.estado, filtroEstado)
		: filtroEstado === 'todos' ? undefined : inArray(pedidosFamilia.estado, ['nuevo', 'alguien_va']);

	const [filas, todasZonas, conteos] = await Promise.all([
		db
			.select({
				id: pedidosFamilia.id,
				zonaK: pedidosFamilia.zonaK,
				barrioNombre: barrios.nombre,
				barrioOtro: pedidosFamilia.barrioOtro,
				categoria: pedidosFamilia.categoria,
				urgente: pedidosFamilia.urgente,
				nombreContacto: pedidosFamilia.nombreContacto,
				telefonoContacto: pedidosFamilia.telefonoContacto,
				cantidadPersonas: pedidosFamilia.cantidadPersonas,
				direccion: pedidosFamilia.direccion,
				mapaUrl: pedidosFamilia.mapaUrl,
				lat: pedidosFamilia.lat,
				lng: pedidosFamilia.lng,
				descripcion: pedidosFamilia.descripcion,
				fuente: pedidosFamilia.fuente,
				estado: pedidosFamilia.estado,
				responsable: pedidosFamilia.responsable,
				notasCoordinacion: pedidosFamilia.notasCoordinacion,
				creado: pedidosFamilia.creado,
				actualizado: pedidosFamilia.actualizado
			})
			.from(pedidosFamilia)
			.leftJoin(barrios, eq(barrios.id, pedidosFamilia.barrioId))
			.where(and(...condiciones, filtroEstadoSql, tareasSql))
			.orderBy(...(pedido ? [desc(eq(pedidosFamilia.id, pedido))] : []), desc(pedidosFamilia.urgente), desc(pedidosFamilia.creado))
			.limit(200),
		db.select({ k: zonas.k, nombre: zonas.nombre, grupo: zonas.grupo }).from(zonas).orderBy(asc(zonas.grupo), asc(zonas.nombre)),
		db.select({ estado: pedidosFamilia.estado, total: count() }).from(pedidosFamilia)
			.where(and(...condiciones)).groupBy(pedidosFamilia.estado)
	]);

	// Contadores por estado dentro del alcance permitido.
	const resumenEstados: Record<EstadoPedido, number> = {
		nuevo: 0,
		alguien_va: 0,
		resuelto: 0,
		descartado: 0
	};

	for (const fila of conteos) resumenEstados[fila.estado] = fila.total;
	const tareasPorPedido = await resumenTareasPorPedido(locals, filas.map((f) => f.id));
	let leyoFamilias = 0;
	const pedidos = filas
		.map((p) => {
			const alcanceFila = { zonaK: p.zonaK, categoria: p.categoria };
			const puedeVerFamilia = puede(locals.accesos, 'familias.ver', alcanceFila);
			const puedeGestionar = puede(locals.accesos, 'pedidos.gestionar', alcanceFila);
			if (puedeVerFamilia) leyoFamilias += 1;

			return {
				id: p.id,
				zonaK: p.zonaK,
				barrio: p.barrioNombre ?? p.barrioOtro,
				categoria: p.categoria,
				urgente: p.urgente,
				cantidadPersonas: p.cantidadPersonas,
				descripcion: p.descripcion,
				fuente: p.fuente,
				estado: p.estado,
				responsable: p.responsable,
				notasCoordinacion: p.notasCoordinacion,
				creado: p.creado,
				actualizado: p.actualizado,
				puedeVerFamilia,
				puedeGestionar,
				tareas: tareasPorPedido.get(p.id) ?? { abiertas: 0, vencidas: 0, sinAsignar: 0 },
				// Datos sensibles: solo viajan al navegador si el rol tiene `familias.ver` en esa zona+categoría.
				nombreContacto: puedeVerFamilia ? p.nombreContacto : null,
				telefonoContacto: puedeVerFamilia ? p.telefonoContacto : null,
				direccion: puedeVerFamilia ? p.direccion : null,
				mapaUrl: puedeVerFamilia ? p.mapaUrl : null,
				lat: puedeVerFamilia ? p.lat : null,
				lng: puedeVerFamilia ? p.lng : null
			};
		});

	// Regla de privacidad: cada lectura de datos sensibles de familias queda en auditoría.
	if (leyoFamilias > 0) {
		await evento(db, locals, {
			objeto: 'familia',
			accion: 'familia.ver',
			datos: {
				cantidad: leyoFamilias,
				filtroEstado,
				filtroZona: filtroZona || null,
				filtroCategoria: filtroCategoria || null
			}
		});
	}

	const zPerm = zonasPermitidas(locals.accesos, 'pedidos.ver');
	const cPerm = categoriasPermitidas(locals.accesos, 'pedidos.ver');

	return {
		pedidos,
		resumenEstados,
		zonasDisponibles:
			zPerm === 'todas' ? todasZonas : todasZonas.filter((z) => zPerm.includes(z.k)),
		categoriasDisponibles:
			cPerm === 'todas'
				? (Object.keys(CATEGORIAS) as Categoria[])
				: (Object.keys(CATEGORIAS) as Categoria[]).filter((c) => cPerm.includes(c)),
		filtros: {
			estado: filtroEstado,
			zona: filtroZona,
			categoria: filtroCategoria,
			tareas: filtroTareas === 'vencidas' || filtroTareas === 'sin_asignar' ? filtroTareas : ''
		}
	};
}

export type DatosPedidosPanel = Awaited<ReturnType<typeof cargarPedidosPanel>>;

export async function actualizarPedidoPanel(locals: App.Locals, form: FormData) {
	const yo = exigir(locals, 'pedidos.gestionar');
	const id = String(form.get('id') ?? '').trim();
	const estado = String(form.get('estado') ?? '').trim();
	const responsable = String(form.get('responsable') ?? '').trim() || null;
	const notasCoordinacion = String(form.get('notasCoordinacion') ?? '').trim() || null;
	const motivo = String(form.get('motivo') ?? '').trim();

	if (!id || !esEstadoPedido(estado)) {
		return fail(400, { accion: 'gestionar', error: 'Elegí un estado válido.' });
	}
	if (estado === 'alguien_va' && !responsable) {
		return fail(400, {
			accion: 'gestionar',
			error: 'Cuando pasás a «Alguien va», anotá quién o qué equipo está yendo.'
		});
	}

	const db = locals.db;
	const [actual] = await db
		.select({
			id: pedidosFamilia.id,
			zonaK: pedidosFamilia.zonaK,
			categoria: pedidosFamilia.categoria,
			estado: pedidosFamilia.estado,
			responsable: pedidosFamilia.responsable,
			asignadoPor: pedidosFamilia.asignadoPor
		})
		.from(pedidosFamilia)
		.where(eq(pedidosFamilia.id, id))
		.limit(1);

	if (!actual) return fail(404, { accion: 'gestionar', error: 'Ese pedido no existe.' });

	// Exige alcance exacto sobre la zona y categoría del pedido.
	exigir(locals, 'pedidos.gestionar', {
		zonaK: actual.zonaK,
		categoria: actual.categoria
	});

	if (estado !== actual.estado && (estado === 'resuelto' || estado === 'descartado') && !motivo) {
		return fail(400, { accion: 'gestionar', error: 'Escribí el motivo del cierre.' });
	}
	// Las tareas abiertas no se cierran solas: cerrar el pedido igual es una excepción registrada.
	const cierra = estado !== actual.estado && (estado === 'resuelto' || estado === 'descartado');
	const tareasAbiertas = cierra ? await tareasAbiertasDelPedido(db, id) : 0;
	if (tareasAbiertas > 0 && form.get('cerrarConTareas') !== 'on') {
		return fail(409, {
			accion: 'gestionar',
			error: `Este pedido tiene ${tareasAbiertas === 1 ? 'una tarea abierta' : tareasAbiertas + ' tareas abiertas'}. Cerralas o confirmá que querés cerrar el pedido igual.`,
			tareasAbiertas
		});
	}
	if ((responsable?.length ?? 0) > 120 || (notasCoordinacion?.length ?? 0) > 1000 || motivo.length > 400) {
		return fail(400, { accion: 'gestionar', error: 'Revisá el largo del responsable, las notas y el motivo.' });
	}

	const ahoraIso = new Date().toISOString();
	await db.batch([
		db
			.update(pedidosFamilia)
			.set({
				estado,
				responsable,
				notasCoordinacion,
				asignadoPor: responsable === actual.responsable ? actual.asignadoPor : responsable ? yo.id : null,
				actualizado: ahoraIso
			})
			.where(eq(pedidosFamilia.id, id)),
		evento(db, locals, {
			objeto: 'pedido_familia',
			registroId: id,
			accion: 'pedido.estado',
			datos: {
				estadoAnterior: actual.estado,
				estadoNuevo: estado,
				responsableAnterior: actual.responsable,
				motivo: estado !== actual.estado ? motivo || null : null,
				responsable,
				...(tareasAbiertas ? { excepcionTareasAbiertas: tareasAbiertas } : {})
			}
		})
	]);

	return { accion: 'gestionar', ok: true };
}

export async function cargarHistorialPedido(locals: App.Locals, id: string) {
	exigir(locals, 'pedidos.gestionar');
	const [pedido] = await locals.db.select({
		zonaK: pedidosFamilia.zonaK, categoria: pedidosFamilia.categoria
	}).from(pedidosFamilia).where(eq(pedidosFamilia.id, id));
	if (!pedido || !puede(locals.accesos, 'pedidos.gestionar', pedido)) return null;

	const cambios = await locals.db.select({
		id: auditoria.id, creado: auditoria.creado, autor: usuarios.nombre, datos: auditoria.datos
	}).from(auditoria).leftJoin(usuarios, eq(usuarios.id, auditoria.usuarioId))
		.where(and(eq(auditoria.objeto, 'pedido_familia'), eq(auditoria.registroId, id), eq(auditoria.accion, 'pedido.estado')))
		.orderBy(desc(auditoria.id)).limit(30);
	return cambios.map(({ datos, ...cambio }) => ({
		...cambio,
		estado: typeof datos?.estadoNuevo === 'string' && esEstadoPedido(datos.estadoNuevo) ? datos.estadoNuevo : null,
		responsable: typeof datos?.responsable === 'string' ? datos.responsable : null,
		motivo: typeof datos?.motivo === 'string' ? datos.motivo : null
	}));
}
