import { esRol, puede, ROLES } from '#lib/features/permisos/permisos.js';
import { exigir, resolverAccesos } from '#lib/features/permisos/permisos.server.js';
import { HORARIOS } from '#lib/features/voluntarios/voluntarios.js';
import {
	asignaciones,
	auditoria,
	gruposWhatsapp,
	pedidosFamilia,
	tareaAsignaciones as ta,
	tareas,
	usuarios,
	voluntarios
} from '#lib/server/db/schema.js';
import { condicionAlcance } from '#lib/shared/server/alcance.server.js';
import { evento, eventoSiCambio } from '#lib/shared/server/auditoria.server.js';
import { error } from '@sveltejs/kit';
import { and, asc, count, desc, eq, inArray, sql, type SQL } from 'drizzle-orm';
import {
	COLABORANDO,
	esPrioridad,
	esVigente,
	faseDe,
	paraguayAUtc,
	vencida,
	VIGENTES,
	type EstadoParticipacion
} from './tareas';

/*
 * Tareas de coordinación. Cada lectura y escritura exige el permiso sobre la
 * zona y categoría del pedido. Los cambios usan control de concurrencia
 * (estado o versión esperados) y quedan en auditoría en el mismo batch.
 */

export type Resultado = { ok: true; id?: string; repetido?: boolean; agregadas?: number } | { ok: false; status: number; error: string };
const fallo = (status: number, mensaje: string): Resultado => ({ ok: false, status, error: mensaje });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const texto = (form: FormData, k: string) => String(form.get(k) ?? '').trim();
const ahoraIso = () => new Date().toISOString();
const CAMBIADA = 'Otra persona cambió esta tarea recién. Revisá cómo quedó y volvé a intentar.';

async function pedidoConAlcance(locals: App.Locals, pedidoId: string, permiso: 'pedidos.ver' | 'pedidos.gestionar') {
	const [p] = await locals.db
		.select({ id: pedidosFamilia.id, zonaK: pedidosFamilia.zonaK, categoria: pedidosFamilia.categoria, estado: pedidosFamilia.estado })
		.from(pedidosFamilia)
		.where(eq(pedidosFamilia.id, pedidoId))
		.limit(1);
	if (!p) error(404, 'Ese pedido no existe.');
	exigir(locals, permiso, { zonaK: p.zonaK, categoria: p.categoria });
	return p;
}

/** Nombres de voluntarios solo para quien puede verlos en esa zona y área. */
function nombreVisible(locals: App.Locals, v: { nombre: string; zonaK: string; categoria: string }) {
	return puede(locals.accesos, 'voluntarios.ver', { zonaK: v.zonaK, categoria: v.categoria }) ? v.nombre : 'Persona voluntaria';
}

/* ---------- Lectura para coordinación ---------- */

export async function cargarTareasPedido(locals: App.Locals, pedidoId: string) {
	const pedido = await pedidoConAlcance(locals, pedidoId, 'pedidos.ver');
	const db = locals.db;
	const alcance = { zonaK: pedido.zonaK, categoria: pedido.categoria };
	const gestionar = puede(locals.accesos, 'pedidos.gestionar', alcance);

	const filas = await db
		.select({
			id: tareas.id, titulo: tareas.titulo, instrucciones: tareas.instrucciones, prioridad: tareas.prioridad,
			limite: tareas.limite, responsableId: tareas.responsableId, responsable: usuarios.nombre,
			grupoId: tareas.grupoId, grupo: gruposWhatsapp.nombre, estado: tareas.estado, version: tareas.version,
			creado: tareas.creado, actualizado: tareas.actualizado
		})
		.from(tareas)
		.leftJoin(usuarios, eq(usuarios.id, tareas.responsableId))
		.leftJoin(gruposWhatsapp, eq(gruposWhatsapp.id, tareas.grupoId))
		.where(eq(tareas.pedidoId, pedido.id))
		.orderBy(asc(tareas.creado));
	const ids = filas.map((t) => t.id);

	const [participaciones, eventos] = ids.length
		? await Promise.all([
				db.select({
					id: ta.id, tareaId: ta.tareaId, voluntarioId: ta.voluntarioId, estado: ta.estado, resultado: ta.resultado,
					motivo: ta.motivo, creado: ta.creado, respondido: ta.respondido, nombre: voluntarios.nombre,
					vEstado: voluntarios.estado, vGrupo: voluntarios.grupoId, zonaK: voluntarios.zonaK,
					categoria: voluntarios.categoria, disponibilidad: voluntarios.disponibilidad
				}).from(ta).innerJoin(voluntarios, eq(voluntarios.id, ta.voluntarioId))
					.where(inArray(ta.tareaId, ids)).orderBy(asc(ta.creado)),
				db.select({ registroId: auditoria.registroId, accion: auditoria.accion, datos: auditoria.datos, creado: auditoria.creado, autor: usuarios.nombre })
					.from(auditoria).leftJoin(usuarios, eq(usuarios.id, auditoria.usuarioId))
					.where(and(eq(auditoria.objeto, 'tarea'), inArray(auditoria.registroId, ids)))
					.orderBy(desc(auditoria.id)).limit(300)
			])
		: [[], []];

	const nombres = new Map(participaciones.map((p) => [p.voluntarioId, nombreVisible(locals, p)]));
	const colaboradores = new Set<string>();
	const ahora = Date.now();

	const lista = filas.map((t) => {
		const propias = participaciones.filter((p) => p.tareaId === t.id);
		const personas = propias.filter((p) => esVigente(p.estado)).map((p) => ({
			id: p.id, voluntarioId: p.voluntarioId, nombre: nombres.get(p.voluntarioId)!, estado: p.estado,
			resultado: p.resultado, motivo: p.motivo, disponibilidad: p.disponibilidad,
			// Señales para reasignar sin tocar el historial.
			alerta: p.vEstado === 'baja' ? 'Se dio de baja' : t.grupoId && p.vGrupo !== t.grupoId ? 'Ya no está en el equipo' : null
		}));
		if (t.estado !== 'cancelada') {
			for (const p of propias) if ((COLABORANDO as readonly string[]).includes(p.estado)) colaboradores.add(p.voluntarioId);
		}
		const ultimaAsignacion = propias.reduce((max, p) => (p.creado > max ? p.creado : max), '');
		const rechazos = propias
			.filter((p) => p.estado === 'rechazada' && (p.respondido ?? '') > ultimaAsignacion)
			.map((p) => ({ nombre: nombres.get(p.voluntarioId)!, motivo: p.motivo }));
		const anteriores = propias.filter((p) => !esVigente(p.estado)).map((p) => ({
			nombre: nombres.get(p.voluntarioId)!, estado: p.estado, motivo: p.motivo
		}));
		const fase = faseDe(t.estado, propias);
		const alertas = personas.filter((p) => p.alerta).length;
		const atencion = t.estado !== 'abierta' ? null
			: !personas.length ? (rechazos.length ? 'Nadie asignado: la persona no puede' : 'Falta asignar personas')
			: rechazos.length ? `${rechazos.length === 1 ? 'Una persona no puede' : rechazos.length + ' personas no pueden'}: asigná a otra`
			: alertas ? 'Revisá a quién reemplazar'
			: null;
		const historial = eventos.filter((e) => e.registroId === t.id).map((e) => ({
			creado: e.creado, texto: describirEvento(e.accion, e.datos ?? {}, e.autor, nombres)
		}));
		return {
			...t, fase, personas, rechazos, anteriores, atencion, historial,
			vencida: t.estado === 'abierta' && vencida(t.limite, ahora)
		};
	});

	const resumen = {
		pendientes: lista.filter((t) => t.fase === 'pendiente').length,
		enCurso: lista.filter((t) => t.fase === 'en_curso').length,
		paraVerificar: lista.filter((t) => t.fase === 'para_verificar').length,
		cerradas: lista.filter((t) => t.fase === 'cerrada' || t.fase === 'cancelada').length,
		abiertas: lista.filter((t) => t.estado === 'abierta').length,
		colaboradores: colaboradores.size
	};

	return {
		pedido: { id: pedido.id, zonaK: pedido.zonaK, categoria: pedido.categoria, estado: pedido.estado },
		gestionar,
		tareas: lista,
		resumen,
		...(gestionar ? await opcionesAsignacion(locals, pedido) : { equipos: [], responsables: [] })
	};
}

export type DatosTareasPedido = Awaited<ReturnType<typeof cargarTareasPedido>>;
export type TareaPanel = DatosTareasPedido['tareas'][number];

function describirEvento(accion: string, d: Record<string, unknown>, autor: string | null, nombres: Map<string, string>) {
	const quien = typeof d.voluntarioId === 'string' ? nombres.get(d.voluntarioId) ?? 'Una persona' : 'Una persona';
	const motivo = typeof d.motivo === 'string' && d.motivo ? `: ${d.motivo}` : '';
	const coord = autor ?? 'Coordinación';
	switch (accion) {
		case 'tarea.crear': return `${coord} creó la tarea`;
		case 'tarea.editar': return `${coord} editó la tarea`;
		case 'tarea.asignar': return `${coord} asignó a ${quien}`;
		case 'tarea.retirar': return `${coord} retiró a ${quien}${motivo}`;
		case 'tarea.devolver': return `${coord} pidió a ${quien} que revise${motivo}`;
		case 'tarea.aceptar': return `${quien} aceptó`;
		case 'tarea.rechazar': return `${quien} no puede${motivo}`;
		case 'tarea.iniciar': return `${quien} empezó`;
		case 'tarea.terminar': return `${quien} avisó que terminó`;
		case 'tarea.cerrar': return `${coord} verificó y cerró la tarea${motivo}`;
		case 'tarea.reabrir': return `${coord} reabrió la tarea${motivo}`;
		case 'tarea.cancelar': return `${coord} canceló la tarea${motivo}`;
		default: return 'Cambio registrado';
	}
}

/** Equipos de la ciudad del pedido, con integrantes confirmados, y responsables posibles. */
async function opcionesAsignacion(locals: App.Locals, pedido: { zonaK: string; categoria: string }) {
	const db = locals.db;
	const [grupos, roles] = await Promise.all([
		db.select({ id: gruposWhatsapp.id, nombre: gruposWhatsapp.nombre, categoria: gruposWhatsapp.categoria, oculto: gruposWhatsapp.oculto })
			.from(gruposWhatsapp).where(eq(gruposWhatsapp.zonaK, pedido.zonaK)).orderBy(asc(gruposWhatsapp.nombre)),
		db.select({ id: usuarios.id, nombre: usuarios.nombre, rol: asignaciones.rol, zonaK: asignaciones.zonaK, categoria: asignaciones.categoria })
			.from(usuarios).innerJoin(asignaciones, eq(asignaciones.usuarioId, usuarios.id))
			.where(eq(usuarios.activo, true)).orderBy(asc(usuarios.nombre))
	]);
	const visibles = grupos.filter((g) => puede(locals.accesos, 'voluntarios.ver', { zonaK: pedido.zonaK, categoria: g.categoria }));
	const miembros = visibles.length
		? await db.select({ id: voluntarios.id, nombre: voluntarios.nombre, grupoId: voluntarios.grupoId, disponibilidad: voluntarios.disponibilidad })
				.from(voluntarios)
				.where(and(inArray(voluntarios.grupoId, visibles.map((g) => g.id)), eq(voluntarios.estado, 'activo'),
					eq(voluntarios.zonaK, pedido.zonaK), condicionAlcance(locals.accesos, 'voluntarios.ver', voluntarios.zonaK, voluntarios.categoria)))
				.orderBy(asc(voluntarios.nombre))
		: [];
	const carga = miembros.length
		? await db.select({ voluntarioId: ta.voluntarioId, n: count() }).from(ta).innerJoin(tareas, eq(tareas.id, ta.tareaId))
				.where(and(inArray(ta.voluntarioId, miembros.map((m) => m.id)), inArray(ta.estado, ['asignada', 'aceptada', 'en_curso']), eq(tareas.estado, 'abierta')))
				.groupBy(ta.voluntarioId)
		: [];
	const cargaDe = new Map(carga.map((c) => [c.voluntarioId, c.n]));
	const vistos = new Set<string>();
	const responsables = roles.filter((r) => {
		if (vistos.has(r.id) || !esRol(r.rol) || !ROLES[r.rol].permisos.includes('pedidos.gestionar')) return false;
		if ((r.zonaK && r.zonaK !== pedido.zonaK) || (r.categoria && r.categoria !== pedido.categoria)) return false;
		vistos.add(r.id);
		return true;
	}).map(({ id, nombre }) => ({ id, nombre }));
	return {
		responsables,
		equipos: visibles.map((g) => ({
			id: g.id, nombre: g.nombre, categoria: g.categoria, pausado: g.oculto,
			miembros: miembros.filter((m) => m.grupoId === g.id).map((m) => ({
				id: m.id, nombre: m.nombre, disponibilidad: m.disponibilidad,
				disponible: HORARIOS.some((h) => h === m.disponibilidad), tareasAbiertas: cargaDe.get(m.id) ?? 0
			}))
		}))
	};
}

/* ---------- Escrituras de coordinación ---------- */

interface Datos { titulo: string; instrucciones: string | null; prioridad: 'normal' | 'alta' | 'urgente'; limite: string | null; responsableId: string | null; grupoId: string | null }

async function leerDatos(locals: App.Locals, form: FormData, pedido: { zonaK: string; categoria: string }, limiteAnterior?: string | null): Promise<Datos | Resultado> {
	const titulo = texto(form, 'titulo');
	const instrucciones = texto(form, 'instrucciones') || null;
	const prioridad = texto(form, 'prioridad') || 'normal';
	const limiteLocal = texto(form, 'limite');
	const responsableId = texto(form, 'responsableId') || null;
	const grupoId = texto(form, 'grupoId') || null;
	if (titulo.length < 3 || titulo.length > 90) return fallo(400, 'Escribí un título corto, de 3 a 90 letras. Ej.: Llevar 5 kits de limpieza.');
	if ((instrucciones?.length ?? 0) > 1000) return fallo(400, 'Las instrucciones son muy largas. Resumilas en menos de 1000 letras.');
	if (!esPrioridad(prioridad)) return fallo(400, 'Elegí una prioridad.');
	let limite: string | null = null;
	if (limiteLocal) {
		limite = paraguayAUtc(limiteLocal);
		if (!limite) return fallo(400, 'Revisá la fecha y la hora límite.');
		if (limite !== limiteAnterior && new Date(limite).getTime() < Date.now() - 60_000)
			return fallo(400, 'La hora límite ya pasó. Elegí una fecha y hora que todavía no llegó.');
	}
	if (responsableId && !puede(await resolverAccesos(locals.db, responsableId), 'pedidos.gestionar', pedido))
		return fallo(400, 'Elegí como responsable a alguien de coordinación de esta ciudad y área.');
	if (grupoId) {
		const [g] = await locals.db.select({ zonaK: gruposWhatsapp.zonaK, categoria: gruposWhatsapp.categoria })
			.from(gruposWhatsapp).where(eq(gruposWhatsapp.id, grupoId)).limit(1);
		if (!g || g.zonaK !== pedido.zonaK || !puede(locals.accesos, 'voluntarios.ver', { zonaK: g.zonaK, categoria: g.categoria }))
			return fallo(400, 'Elegí un equipo de la ciudad del pedido.');
	}
	return { titulo, instrucciones, prioridad, limite, responsableId, grupoId };
}

/** Personas válidas para asignar: confirmadas en el equipo de la tarea y dentro del alcance. */
async function validarPersonas(locals: App.Locals, tarea: { zonaK: string; grupoId: string | null }, ids: string[]) {
	const unicos = [...new Set(ids.filter(Boolean))];
	if (!unicos.length) return { ok: true as const, ids: [] };
	if (!tarea.grupoId) return { ok: false as const, error: 'Elegí primero un equipo para asignar personas.' };
	if (unicos.length > 30) return { ok: false as const, error: 'Podés asignar hasta 30 personas por vez.' };
	const filas = await locals.db.select({ id: voluntarios.id }).from(voluntarios).where(and(
		inArray(voluntarios.id, unicos), eq(voluntarios.estado, 'activo'), eq(voluntarios.grupoId, tarea.grupoId),
		eq(voluntarios.zonaK, tarea.zonaK), condicionAlcance(locals.accesos, 'voluntarios.ver', voluntarios.zonaK, voluntarios.categoria)
	));
	if (filas.length !== unicos.length)
		return { ok: false as const, error: 'Alguna persona ya no está confirmada en el equipo. Volvé a elegir.' };
	return { ok: true as const, ids: unicos };
}

function insertarAsignaciones(locals: App.Locals, tareaId: string, ids: string[], cuando: string) {
	const yo = locals.usuario?.id ?? null;
	return ids.flatMap((voluntarioId) => {
		const id = crypto.randomUUID();
		return [
			locals.db.insert(ta).values({ id, tareaId, voluntarioId, estado: 'asignada', asignadoPor: yo, creado: cuando, actualizado: cuando })
				.onConflictDoNothing().returning({ id: ta.id }),
			eventoSiCambio(locals.db, locals, { objeto: 'tarea', registroId: tareaId, accion: 'tarea.asignar', datos: { asignacionId: id, voluntarioId } })
		];
	});
}

async function tareaDelPedido(locals: App.Locals, pedidoId: string, tareaId: string) {
	const [t] = await locals.db.select().from(tareas).where(and(eq(tareas.id, tareaId), eq(tareas.pedidoId, pedidoId))).limit(1);
	if (t) exigir(locals, 'pedidos.gestionar', { zonaK: t.zonaK, categoria: t.categoria });
	return t;
}

async function participacionDelPedido(locals: App.Locals, pedidoId: string, asignacionId: string) {
	const [fila] = await locals.db.select({ a: ta, t: tareas }).from(ta).innerJoin(tareas, eq(tareas.id, ta.tareaId))
		.where(and(eq(ta.id, asignacionId), eq(tareas.pedidoId, pedidoId))).limit(1);
	if (fila) exigir(locals, 'pedidos.gestionar', { zonaK: fila.t.zonaK, categoria: fila.t.categoria });
	return fila;
}

const motivoValido = (m: string) => m.length >= 3 && m.length <= 300;

export async function operarTarea(locals: App.Locals, pedidoId: string, form: FormData): Promise<Resultado> {
	const pedido = await pedidoConAlcance(locals, pedidoId, 'pedidos.gestionar');
	const db = locals.db;
	const yo = locals.usuario!.id;
	const operacion = texto(form, 'operacion');
	const motivo = texto(form, 'motivo');
	const cuando = ahoraIso();

	switch (operacion) {
		case 'crear': {
			const idForm = texto(form, 'id');
			const id = UUID.test(idForm) ? idForm.toLowerCase() : crypto.randomUUID();
			const [existe] = await db.select({ pedidoId: tareas.pedidoId }).from(tareas).where(eq(tareas.id, id)).limit(1);
			// Un reintento (doble toque o señal que se cortó) no duplica la tarea.
			if (existe) return existe.pedidoId === pedido.id ? { ok: true, id, repetido: true } : fallo(409, 'Volvé a abrir el formulario.');
			const datos = await leerDatos(locals, form, pedido);
			if ('ok' in datos) return datos;
			const personas = await validarPersonas(locals, { zonaK: pedido.zonaK, grupoId: datos.grupoId }, form.getAll('personas').map(String));
			if (!personas.ok) return fallo(400, personas.error);
			try {
				await db.batch([
					db.insert(tareas).values({ id, pedidoId: pedido.id, zonaK: pedido.zonaK, categoria: pedido.categoria, ...datos, creadoPor: yo, creado: cuando, actualizado: cuando }),
					evento(db, locals, { objeto: 'tarea', registroId: id, accion: 'tarea.crear',
						datos: { pedidoId: pedido.id, prioridad: datos.prioridad, limite: datos.limite, grupoId: datos.grupoId, responsableId: datos.responsableId, personas: personas.ids.length } }),
					...insertarAsignaciones(locals, id, personas.ids, cuando)
				]);
			} catch (e) {
				const [ya] = await db.select({ id: tareas.id }).from(tareas).where(eq(tareas.id, id)).limit(1);
				if (ya) return { ok: true, id, repetido: true };
				throw e;
			}
			return { ok: true, id };
		}
		case 'editar': {
			const t = await tareaDelPedido(locals, pedido.id, texto(form, 'tareaId'));
			if (!t) return fallo(404, 'Esa tarea ya no existe.');
			if (t.estado !== 'abierta') return fallo(409, 'Reabrí la tarea para editarla.');
			const version = Number(texto(form, 'version'));
			if (version !== t.version) return fallo(409, CAMBIADA);
			const datos = await leerDatos(locals, form, t, t.limite);
			if ('ok' in datos) return datos;
			const cambios = (Object.keys(datos) as (keyof Datos)[]).filter((k) => datos[k] !== t[k]);
			if (!cambios.length) return { ok: true, id: t.id };
			const [filas] = await db.batch([
				db.update(tareas).set({ ...datos, version: t.version + 1, actualizado: cuando })
					.where(and(eq(tareas.id, t.id), eq(tareas.version, t.version), eq(tareas.estado, 'abierta'))).returning({ id: tareas.id }),
				eventoSiCambio(db, locals, { objeto: 'tarea', registroId: t.id, accion: 'tarea.editar',
					datos: { cambios, grupoAnterior: cambios.includes('grupoId') ? t.grupoId : undefined, grupoId: datos.grupoId } })
			]);
			return filas.length ? { ok: true, id: t.id } : fallo(409, CAMBIADA);
		}
		case 'asignar': {
			const t = await tareaDelPedido(locals, pedido.id, texto(form, 'tareaId'));
			if (!t) return fallo(404, 'Esa tarea ya no existe.');
			if (t.estado !== 'abierta') return fallo(409, 'Reabrí la tarea para asignar personas.');
			const personas = await validarPersonas(locals, t, form.getAll('personas').map(String));
			if (!personas.ok) return fallo(400, personas.error);
			if (!personas.ids.length) return fallo(400, 'Elegí al menos una persona.');
			const consultas = insertarAsignaciones(locals, t.id, personas.ids, cuando);
			const resultados: unknown[] = await db.batch(consultas as [(typeof consultas)[number], ...typeof consultas]);
			const agregadas = resultados.filter((r, i) => i % 2 === 0 && Array.isArray(r) && r.length > 0).length;
			return { ok: true, id: t.id, agregadas };
		}
		case 'retirar':
		case 'reemplazar':
		case 'devolver': {
			const fila = await participacionDelPedido(locals, pedido.id, texto(form, 'asignacionId'));
			if (!fila) return fallo(404, 'Esa asignación ya no existe.');
			const { a, t } = fila;
			if (t.estado !== 'abierta') return fallo(409, 'Reabrí la tarea para hacer cambios.');
			if (!motivoValido(motivo)) return fallo(400, 'Contá brevemente el motivo (de 3 a 300 letras).');
			const devolver = operacion === 'devolver';
			if (devolver ? a.estado !== 'terminada' : !esVigente(a.estado)) return fallo(409, CAMBIADA);
			let nuevas: string[] = [];
			if (operacion === 'reemplazar') {
				const personas = await validarPersonas(locals, t, [texto(form, 'voluntarioId')]);
				if (!personas.ok) return fallo(400, personas.error);
				if (!personas.ids.length || personas.ids[0] === a.voluntarioId) return fallo(400, 'Elegí a otra persona del equipo.');
				nuevas = personas.ids;
			}
			const estadoNuevo: EstadoParticipacion = devolver ? 'en_curso' : 'retirada';
			const [filas] = await db.batch([
				db.update(ta).set({ estado: estadoNuevo, motivo, actualizado: cuando })
					.where(and(eq(ta.id, a.id), eq(ta.estado, a.estado))).returning({ id: ta.id }),
				eventoSiCambio(db, locals, { objeto: 'tarea', registroId: t.id, accion: devolver ? 'tarea.devolver' : 'tarea.retirar',
					datos: { asignacionId: a.id, voluntarioId: a.voluntarioId, estadoAnterior: a.estado, estadoNuevo, motivo } }),
				...insertarAsignaciones(locals, t.id, nuevas, cuando)
			]);
			return filas.length ? { ok: true, id: t.id } : fallo(409, CAMBIADA);
		}
		case 'cerrar':
		case 'reabrir':
		case 'cancelar': {
			const t = await tareaDelPedido(locals, pedido.id, texto(form, 'tareaId'));
			if (!t) return fallo(404, 'Esa tarea ya no existe.');
			if (Number(texto(form, 'version')) !== t.version) return fallo(409, CAMBIADA);
			const desde = operacion === 'reabrir' ? t.estado !== 'abierta' : t.estado === 'abierta';
			if (!desde) return fallo(409, CAMBIADA);
			let datos: Record<string, unknown> = { estadoAnterior: t.estado };
			if (operacion === 'cerrar') {
				const vigentes = await db.select({ estado: ta.estado }).from(ta).where(and(eq(ta.tareaId, t.id), inArray(ta.estado, [...VIGENTES])));
				const sinTerminar = vigentes.filter((p) => p.estado !== 'terminada').length;
				const excepcion = !vigentes.length || sinTerminar > 0;
				// Cerrar con trabajo sin terminar es una excepción: exige motivo.
				if (excepcion && !motivoValido(motivo)) return fallo(400, 'Hay personas que todavía no terminaron. Contá por qué la cerrás igual.');
				datos = { ...datos, excepcion, sinTerminar };
			} else if (!motivoValido(motivo)) return fallo(400, 'Contá brevemente el motivo (de 3 a 300 letras).');
			const estadoNuevo = operacion === 'cerrar' ? 'cerrada' : operacion === 'cancelar' ? 'cancelada' : 'abierta';
			const [filas] = await db.batch([
				db.update(tareas).set({ estado: estadoNuevo, version: t.version + 1, actualizado: cuando })
					.where(and(eq(tareas.id, t.id), eq(tareas.version, t.version))).returning({ id: tareas.id }),
				eventoSiCambio(db, locals, { objeto: 'tarea', registroId: t.id, accion: `tarea.${operacion}`,
					datos: { ...datos, estadoNuevo, motivo: motivo || null } })
			]);
			return filas.length ? { ok: true, id: t.id } : fallo(409, CAMBIADA);
		}
		default:
			return fallo(400, 'Acción desconocida.');
	}
}

/* ---------- Resúmenes para Inicio y la lista de pedidos ---------- */

export const sinPersonasSql = sql`not exists (select 1 from ${ta} where ${ta.tareaId} = ${tareas.id} and ${ta.estado} in ('asignada', 'aceptada', 'en_curso', 'terminada'))`;
export const vencidaSql = () => sql`${tareas.limite} is not null and ${tareas.limite} < ${ahoraIso()}`;

/** Tareas abiertas vencidas y sin personas dentro del alcance de pedidos.ver. */
export async function contarTareasInicio(locals: App.Locals) {
	if (!puede(locals.accesos, 'pedidos.ver')) return { vencidas: 0, sinAsignar: 0 };
	const alcance = condicionAlcance(locals.accesos, 'pedidos.ver', tareas.zonaK, tareas.categoria);
	const [fila] = await locals.db.select({
		vencidas: sql<number>`coalesce(sum(case when ${vencidaSql()} then 1 else 0 end), 0)`,
		sinAsignar: sql<number>`coalesce(sum(case when ${sinPersonasSql} then 1 else 0 end), 0)`
	}).from(tareas).where(and(alcance, eq(tareas.estado, 'abierta')));
	return { vencidas: Number(fila?.vencidas ?? 0), sinAsignar: Number(fila?.sinAsignar ?? 0) };
}

/** Conteo por pedido para las filas de la bandeja. */
export async function resumenTareasPorPedido(locals: App.Locals, pedidoIds: string[]) {
	if (!pedidoIds.length) return new Map<string, { abiertas: number; vencidas: number; sinAsignar: number }>();
	const filas = await locals.db.select({
		pedidoId: tareas.pedidoId,
		abiertas: count(),
		vencidas: sql<number>`coalesce(sum(case when ${vencidaSql()} then 1 else 0 end), 0)`,
		sinAsignar: sql<number>`coalesce(sum(case when ${sinPersonasSql} then 1 else 0 end), 0)`
	}).from(tareas).where(and(inArray(tareas.pedidoId, pedidoIds), eq(tareas.estado, 'abierta'))).groupBy(tareas.pedidoId);
	return new Map(filas.map((f) => [f.pedidoId!, { abiertas: f.abiertas, vencidas: Number(f.vencidas), sinAsignar: Number(f.sinAsignar) }]));
}

/** Filtro de pedidos que tienen tareas vencidas o sin asignar. */
export function filtroPedidosPorTareas(filtro: string, colPedidoId: SQL | typeof pedidosFamilia.id): SQL | undefined {
	if (filtro !== 'vencidas' && filtro !== 'sin_asignar') return undefined;
	const condicion = filtro === 'vencidas' ? vencidaSql() : sinPersonasSql;
	return sql`exists (select 1 from ${tareas} where ${tareas.pedidoId} = ${colPedidoId} and ${tareas.estado} = 'abierta' and ${condicion})`;
}

export async function tareasAbiertasDelPedido(db: App.Locals['db'], pedidoId: string) {
	const [fila] = await db.select({ n: count() }).from(tareas).where(and(eq(tareas.pedidoId, pedidoId), eq(tareas.estado, 'abierta')));
	return fila?.n ?? 0;
}
