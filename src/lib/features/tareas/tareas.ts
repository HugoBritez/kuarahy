/*
 * Tareas: textos, estados y hora de Paraguay. Se puede importar desde el
 * navegador; las reglas de verdad están en tareas.server.ts.
 */

export const PRIORIDADES = { normal: 'Normal', alta: 'Alta', urgente: 'Urgente' } as const;
export type Prioridad = keyof typeof PRIORIDADES;
export const esPrioridad = (v: unknown): v is Prioridad =>
	typeof v === 'string' && Object.hasOwn(PRIORIDADES, v);

export const ESTADOS_TAREA = { abierta: 'Abierta', cerrada: 'Cerrada', cancelada: 'Cancelada' } as const;
export type EstadoTarea = keyof typeof ESTADOS_TAREA;

/** Cómo lo ve coordinación. */
export const ESTADOS_PARTICIPACION = {
	asignada: 'Sin responder',
	aceptada: 'Aceptó',
	en_curso: 'En camino',
	terminada: 'Terminó',
	rechazada: 'No puede',
	retirada: 'Retirada'
} as const;
export type EstadoParticipacion = keyof typeof ESTADOS_PARTICIPACION;
export const esEstadoParticipacion = (v: unknown): v is EstadoParticipacion =>
	typeof v === 'string' && Object.hasOwn(ESTADOS_PARTICIPACION, v);

/** Participaciones que siguen contando (las otras quedan como historial). */
export const VIGENTES = ['asignada', 'aceptada', 'en_curso', 'terminada'] as const;
/** Quien ya dijo que sí: cuenta como colaborador del pedido. */
export const COLABORANDO = ['aceptada', 'en_curso', 'terminada'] as const;

export const esVigente = (e: EstadoParticipacion) => (VIGENTES as readonly string[]).includes(e);

/** Fase de una tarea abierta según sus participaciones. */
export type Fase = 'pendiente' | 'en_curso' | 'para_verificar' | 'cerrada' | 'cancelada';
export const FASES: Record<Fase, string> = {
	pendiente: 'Pendiente',
	en_curso: 'En curso',
	para_verificar: 'Para verificar',
	cerrada: 'Cerrada',
	cancelada: 'Cancelada'
};

export function faseDe(estado: EstadoTarea, participaciones: readonly { estado: EstadoParticipacion }[]): Fase {
	if (estado !== 'abierta') return estado;
	const vigentes = participaciones.filter((p) => esVigente(p.estado));
	if (vigentes.length && vigentes.every((p) => p.estado === 'terminada')) return 'para_verificar';
	if (vigentes.some((p) => p.estado !== 'asignada')) return 'en_curso';
	return 'pendiente';
}

/** Motivos rápidos para decir que no, así nadie tiene que escribir. */
export const MOTIVOS_RECHAZO = ['No tengo tiempo', 'Estoy lejos', 'No tengo cómo ir', 'Otro motivo'] as const;

/* ---------- Hora de Paraguay ---------- */

export const ZONA_HORARIA = 'America/Asuncion';

function partes(fecha: Date) {
	const f = new Intl.DateTimeFormat('en-US', {
		timeZone: ZONA_HORARIA, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
		hour: '2-digit', minute: '2-digit'
	}).formatToParts(fecha);
	const v = (t: string) => Number(f.find((p) => p.type === t)?.value);
	return { y: v('year'), m: v('month'), d: v('day'), h: v('hour'), min: v('minute') };
}

/** «2026-12-20T18:00» en hora de Paraguay → ISO en UTC. Null si no es válida. */
export function paraguayAUtc(local: string): string | null {
	const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local.trim());
	if (!m) return null;
	const [y, mes, d, h, min] = m.slice(1).map(Number) as [number, number, number, number, number];
	const buscado = Date.UTC(y, mes - 1, d, h, min);
	if (Number.isNaN(buscado)) return null;
	// Se ajusta dos veces por si la fecha cae en un cambio de horario.
	let utc = buscado;
	for (let i = 0; i < 2; i++) {
		const p = partes(new Date(utc));
		utc += buscado - Date.UTC(p.y, p.m - 1, p.d, p.h, p.min);
	}
	const p = partes(new Date(utc));
	if (p.y !== y || p.m !== mes || p.d !== d) return null;
	return new Date(utc).toISOString();
}

/** ISO en UTC → «2026-12-20T18:00» en hora de Paraguay, para un input. */
export function utcAParaguay(iso: string | null | undefined): string {
	if (!iso) return '';
	const p = partes(new Date(iso));
	const dos = (n: number) => String(n).padStart(2, '0');
	return `${p.y}-${dos(p.m)}-${dos(p.d)}T${dos(p.h)}:${dos(p.min)}`;
}

/** «sáb. 20/12, 18:00» o «hoy, 18:00». */
export function formatearLimite(iso: string, ahora = new Date()): string {
	const fecha = new Date(iso);
	const hora = new Intl.DateTimeFormat('es-PY', { timeZone: ZONA_HORARIA, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(fecha);
	const dia = (d: Date) => utcAParaguay(d.toISOString()).slice(0, 10);
	const manana = new Date(ahora.getTime() + 86400000);
	if (dia(fecha) === dia(ahora)) return `hoy, ${hora}`;
	if (dia(fecha) === dia(manana)) return `mañana, ${hora}`;
	const fechaCorta = new Intl.DateTimeFormat('es-PY', { timeZone: ZONA_HORARIA, weekday: 'short', day: '2-digit', month: '2-digit' }).format(fecha);
	return `${fechaCorta}, ${hora}`;
}

export const vencida = (limite: string | null, ahora = Date.now()) =>
	!!limite && new Date(limite).getTime() < ahora;
