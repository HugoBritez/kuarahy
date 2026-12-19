import { invalidarCachePublico } from '#lib/features/emergencia/emergencia.server.js';
import { puede } from '#lib/features/permisos/permisos.js';
import { exigir } from '#lib/features/permisos/permisos.server.js';
import {
	auditoria,
	lugares,
	pedidosFamilia,
	situacionOficial,
	voluntarios,
	zonas
} from '#lib/server/db/schema.js';
import { condicionAlcance } from '#lib/shared/server/alcance.server.js';
import { evento } from '#lib/shared/server/auditoria.server.js';
import { contarTareasInicio } from '#lib/features/tareas/tareas.server.js';
import { fail, redirect } from '@sveltejs/kit';
import { and, asc, count, desc, eq, inArray, isNull, sql } from 'drizzle-orm';

/** Todo lo que está bajo /panel exige sesión. Cada página además exige su permiso. */
export function cargarPanel(locals: App.Locals, url: URL) {
	if (!locals.usuario) redirect(303, `/entrar?volver=${encodeURIComponent(url.pathname)}`);
	// Los accesos no son secretos: el navegador los usa solo para mostrar u ocultar.
	return { usuario: locals.usuario, accesos: locals.accesos };
}

export type DatosPanel = ReturnType<typeof cargarPanel>;

/** Inicio del panel: alcance del usuario + métricas operativas filtradas por su rol. */
export async function cargarInicio(locals: App.Locals) {
	const db = locals.db;
	const claves = [...new Set(locals.accesos.flatMap((a) => (a.zonaK ? [a.zonaK] : [])))];

	const [filasZonas, [oficial]] = await Promise.all([
		claves.length
			? db.select({ k: zonas.k, nombre: zonas.nombre }).from(zonas).where(inArray(zonas.k, claves))
			: Promise.resolve([]),
		db.select().from(situacionOficial).where(eq(situacionOficial.id, 1)).limit(1)
	]);

	const alcance = condicionAlcance(locals.accesos, 'pedidos.ver', pedidosFamilia.zonaK, pedidosFamilia.categoria);
	const pendientes = await db.select({
		id: pedidosFamilia.id, zonaK: pedidosFamilia.zonaK, zona: zonas.nombre,
		categoria: pedidosFamilia.categoria, urgente: pedidosFamilia.urgente,
		creado: pedidosFamilia.creado, descripcion: pedidosFamilia.descripcion
	}).from(pedidosFamilia).innerJoin(zonas, eq(zonas.k, pedidosFamilia.zonaK))
		.where(and(alcance, eq(pedidosFamilia.estado, 'nuevo'), isNull(pedidosFamilia.responsable)))
		.orderBy(desc(pedidosFamilia.urgente), asc(pedidosFamilia.creado)).limit(6);
	let pedidosNuevos = 0;
	let pedidosEnCamino = 0;
	if (puede(locals.accesos, 'pedidos.ver')) {
		const cond = condicionAlcance(
			locals.accesos,
			'pedidos.ver',
			pedidosFamilia.zonaK,
			pedidosFamilia.categoria
		);
		const [nuevos, camino] = await Promise.all([
			db
				.select({ n: count() })
				.from(pedidosFamilia)
				.where(cond ? and(cond, eq(pedidosFamilia.estado, 'nuevo')) : eq(pedidosFamilia.estado, 'nuevo')),
			db
				.select({ n: count() })
				.from(pedidosFamilia)
				.where(
					cond
						? and(cond, eq(pedidosFamilia.estado, 'alguien_va'))
						: eq(pedidosFamilia.estado, 'alguien_va')
				)
		]);
		pedidosNuevos = nuevos[0]?.n ?? 0;
		pedidosEnCamino = camino[0]?.n ?? 0;
	}

	let voluntariosPendientes = 0;
	let voluntariosTotal = 0;
	if (puede(locals.accesos, 'voluntarios.ver')) {
		const cond = condicionAlcance(
			locals.accesos,
			'voluntarios.ver',
			voluntarios.zonaK,
			voluntarios.categoria
		);
		const [pend, tot] = await Promise.all([
			db
				.select({ n: count() })
				.from(voluntarios)
				.where(
					cond ? and(cond, eq(voluntarios.estado, 'pendiente')) : eq(voluntarios.estado, 'pendiente')
				),
			db.select({ n: count() }).from(voluntarios).where(cond)
		]);
		voluntariosPendientes = pend[0]?.n ?? 0;
		voluntariosTotal = tot[0]?.n ?? 0;
	}

	let lugaresSinVerificar = 0;
	if (puede(locals.accesos, 'lugares.editar')) {
		const cond = condicionAlcance(locals.accesos, 'lugares.editar', lugares.zonaK);
		const baseWhere = and(eq(lugares.oculto, false), eq(lugares.verificado, false));
		const [sinVer] = await db
			.select({ n: count() })
			.from(lugares)
			.where(cond ? and(cond, baseWhere) : baseWhere);
		lugaresSinVerificar = sinVer?.n ?? 0;
	}

	const tareasResumen = await contarTareasInicio(locals);

	return {
		pendientes: pendientes.map(p => ({ ...p, gestionar: puede(locals.accesos, 'pedidos.gestionar', p) })),
		nombresZona: Object.fromEntries(filasZonas.map((z) => [z.k, z.nombre])),
		situacionOficial: oficial ?? null,
		resumen: {
			pedidosNuevos,
			pedidosEnCamino,
			voluntariosPendientes,
			voluntariosTotal,
			lugaresSinVerificar,
			tareasVencidas: tareasResumen.vencidas,
			tareasSinAsignar: tareasResumen.sinAsignar
		}
	};
}

export type DatosInicio = Awaited<ReturnType<typeof cargarInicio>>;

export async function guardarSituacionOficial(locals: App.Locals, form: FormData, origen: string) {
	exigir(locals, 'situacion.editar');
	const familias = Number(form.get('familias') ?? NaN);
	const refugios = Number(form.get('refugios') ?? NaN);
	const fecha = String(form.get('fecha') ?? '').trim();
	const fuente = String(form.get('fuente') ?? '').trim();

	if (!Number.isInteger(familias) || familias < 0 || !Number.isInteger(refugios) || refugios < 0) {
		return fail(400, { accion: 'situacion', error: 'Ingresá números enteros válidos.' });
	}
	if (!fecha || !fuente) {
		return fail(400, { accion: 'situacion', error: 'Completá la fecha y la fuente oficial.' });
	}

	const db = locals.db;
	await db.batch([
		db
			.insert(situacionOficial)
			.values({ id: 1, familias, refugios, fecha, fuente })
			.onConflictDoUpdate({
				target: situacionOficial.id,
				set: { familias, refugios, fecha, fuente }
			}),
		evento(db, locals, {
			objeto: 'situacion_oficial',
			registroId: '1',
			accion: 'situacion.actualizar',
			datos: { familias, refugios, fecha, fuente }
		})
	]);

	await invalidarCachePublico(origen);
	return { accion: 'situacion', ok: true };
}

export async function asignarDesdeInicio(locals: App.Locals, form: FormData) {
	const usuario = exigir(locals, 'pedidos.gestionar');
	const id = String(form.get('id') ?? '');
	const responsable = String(form.get('responsable') ?? '').trim();
	if (!responsable || responsable.length > 120) return fail(400, { error: 'Ingresá una persona o equipo.' });
	const alcance = condicionAlcance(locals.accesos, 'pedidos.gestionar', pedidosFamilia.zonaK, pedidosFamilia.categoria);
	const datos = JSON.stringify({ estadoAnterior: 'nuevo', estadoNuevo: 'alguien_va', responsable });
	// changes() corresponde al UPDATE anterior en la misma transacción de D1.
	const [filas] = await locals.db.batch([
		locals.db.update(pedidosFamilia).set({
			estado: 'alguien_va', responsable, asignadoPor: usuario.id, actualizado: new Date().toISOString()
		}).where(and(alcance, eq(pedidosFamilia.id, id), eq(pedidosFamilia.estado, 'nuevo'),
			isNull(pedidosFamilia.responsable))).returning({ id: pedidosFamilia.id }),
		locals.db.insert(auditoria).select(sql`
			select null, ${usuario.id}, 'pedido_familia', ${id}, 'pedido.estado', ${datos}, ${locals.ip},
			strftime('%Y-%m-%dT%H:%M:%fZ','now') where changes() = 1
		`)
	]);
	if (!filas.length) return fail(409, { error: 'El pedido ya cambió. Actualizá el resumen.' });
	return { ok: true };
}
