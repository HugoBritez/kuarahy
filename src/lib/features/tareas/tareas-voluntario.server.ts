import { barrios, pedidosFamilia, tareaAsignaciones as ta, tareas, usuarios, voluntarios, zonas } from '#lib/server/db/schema.js';
import { eventoSiCambio } from '#lib/shared/server/auditoria.server.js';
import { and, asc, eq, inArray, type SQL } from 'drizzle-orm';
import { MOTIVOS_RECHAZO, VIGENTES, type EstadoParticipacion } from './tareas';

/*
 * «Mis tareas» de una persona voluntaria. `condicion` sale de
 * accesoVoluntario (cuenta de Google o sesión del dispositivo, nunca bajas).
 * Solo devuelve sus participaciones vigentes en tareas abiertas, sin datos
 * de la familia (teléfono, nombre, dirección) ni notas internas.
 */

async function miId(locals: App.Locals, condicion: SQL) {
	const [fila] = await locals.db.select({ id: voluntarios.id }).from(voluntarios).where(condicion).limit(1);
	return fila?.id ?? null;
}

export async function cargarMisTareas(locals: App.Locals, condicion: SQL) {
	const id = await miId(locals, condicion);
	if (!id) return null;
	const filas = await locals.db.select({
		id: ta.id, estado: ta.estado, resultado: ta.resultado, motivo: ta.motivo, creado: ta.creado,
		titulo: tareas.titulo, instrucciones: tareas.instrucciones, prioridad: tareas.prioridad, limite: tareas.limite,
		zona: zonas.nombre, barrio: barrios.nombre, barrioOtro: pedidosFamilia.barrioOtro, coordina: usuarios.nombre
	}).from(ta)
		.innerJoin(tareas, eq(tareas.id, ta.tareaId))
		.innerJoin(zonas, eq(zonas.k, tareas.zonaK))
		.leftJoin(pedidosFamilia, eq(pedidosFamilia.id, tareas.pedidoId))
		.leftJoin(barrios, eq(barrios.id, pedidosFamilia.barrioId))
		.leftJoin(usuarios, eq(usuarios.id, tareas.responsableId))
		.where(and(eq(ta.voluntarioId, id), inArray(ta.estado, [...VIGENTES]), eq(tareas.estado, 'abierta')))
		.orderBy(asc(ta.creado));
	const orden: Record<string, number> = { asignada: 0, en_curso: 1, aceptada: 2, terminada: 3 };
	return filas
		.map(({ barrio, barrioOtro, ...t }) => ({ ...t, lugar: [t.zona, barrio ?? barrioOtro].filter(Boolean).join(' · ') }))
		.sort((a, b) => (orden[a.estado]! - orden[b.estado]!) || (a.limite ?? '9').localeCompare(b.limite ?? '9'));
}

export type MiTarea = NonNullable<Awaited<ReturnType<typeof cargarMisTareas>>>[number];

const TRANSICIONES: Record<string, { desde: EstadoParticipacion[]; hacia: EstadoParticipacion }> = {
	aceptar: { desde: ['asignada'], hacia: 'aceptada' },
	rechazar: { desde: ['asignada', 'aceptada'], hacia: 'rechazada' },
	iniciar: { desde: ['asignada', 'aceptada'], hacia: 'en_curso' },
	terminar: { desde: ['aceptada', 'en_curso'], hacia: 'terminada' }
};

/** Responde una participación propia. Devuelve el status HTTP y un mensaje para la persona. */
export async function responderTarea(locals: App.Locals, condicion: SQL, form: FormData): Promise<{ status: number; error?: string }> {
	const accion = String(form.get('accion') ?? '');
	const paso = TRANSICIONES[accion];
	if (!paso) return { status: 400, error: 'Acción desconocida.' };
	const voluntarioId = await miId(locals, condicion);
	if (!voluntarioId) return { status: 401, error: 'Tu sesión venció. Volvé a entrar desde Ayudar.' };
	const asignacionId = String(form.get('id') ?? '');
	const resultado = String(form.get('resultado') ?? '').trim();
	let motivo = String(form.get('motivo') ?? '').trim();
	if (accion === 'terminar' && (resultado.length < 3 || resultado.length > 500))
		return { status: 400, error: 'Contá en pocas palabras qué hiciste (por ejemplo: «Entregamos 3 kits»).' };
	if (accion === 'rechazar') {
		if (!motivo) motivo = MOTIVOS_RECHAZO[3];
		if (motivo.length > 200) return { status: 400, error: 'El motivo es muy largo.' };
	}

	const [actual] = await locals.db.select({ estado: ta.estado, tareaId: ta.tareaId, tareaEstado: tareas.estado })
		.from(ta).innerJoin(tareas, eq(tareas.id, ta.tareaId))
		.where(and(eq(ta.id, asignacionId), eq(ta.voluntarioId, voluntarioId))).limit(1);
	// Una tarea ajena se responde igual que una inexistente: no se confirma que existe.
	if (!actual) return { status: 404, error: 'Esta tarea ya no está asignada a vos.' };
	if (actual.tareaEstado !== 'abierta') return { status: 409, error: 'Coordinación ya cerró esta tarea.' };
	if (actual.estado === paso.hacia) return { status: 200 }; // doble toque: ya quedó hecho
	if (!paso.desde.includes(actual.estado)) return { status: 409, error: 'Esta tarea cambió. Te mostramos cómo quedó.' };

	const cuando = new Date().toISOString();
	const [filas] = await locals.db.batch([
		locals.db.update(ta).set({
			estado: paso.hacia, actualizado: cuando, respondido: cuando,
			...(accion === 'terminar' ? { resultado } : {}),
			...(accion === 'rechazar' ? { motivo } : {})
		}).where(and(eq(ta.id, asignacionId), eq(ta.voluntarioId, voluntarioId), eq(ta.estado, actual.estado))).returning({ id: ta.id }),
		eventoSiCambio(locals.db, locals, {
			objeto: 'tarea', registroId: actual.tareaId, accion: `tarea.${accion}`,
			datos: { asignacionId, voluntarioId, por: 'voluntario', estadoAnterior: actual.estado, estadoNuevo: paso.hacia, motivo: accion === 'rechazar' ? motivo : undefined }
		})
	]);
	return filas.length ? { status: 200 } : { status: 409, error: 'Esta tarea cambió. Te mostramos cómo quedó.' };
}
