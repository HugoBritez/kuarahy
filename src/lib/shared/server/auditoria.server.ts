import type { Db } from '#lib/server/db/index.js';
import { sql } from 'drizzle-orm';
import { auditoria } from '#lib/server/db/schema.js';

export interface Evento {
	objeto: string;
	registroId?: string | null;
	accion: string;
	datos?: Record<string, unknown>;
}

/**
 * Arma el insert de un evento de auditoría. Devuelve la consulta sin
 * ejecutarla, para mandarla en el mismo `db.batch` que el cambio que registra
 * (D1 corre el batch entero o nada).
 */
export function evento(db: Db, locals: App.Locals, e: Evento) {
	return db.insert(auditoria).values({
		usuarioId: locals.usuario?.id ?? null,
		objeto: e.objeto,
		registroId: e.registroId ?? null,
		accion: e.accion,
		datos: e.datos ?? null,
		ip: locals.ip
	});
}

/**
 * Igual que `evento`, pero solo registra si la consulta anterior del mismo
 * batch cambió alguna fila (`changes()`). Sirve para cambios con control de
 * concurrencia: si otra persona ganó la carrera, no queda un evento falso.
 */
export function eventoSiCambio(db: Db, locals: App.Locals, e: Evento) {
	return db.insert(auditoria).select(sql`
		select null, ${locals.usuario?.id ?? null}, ${e.objeto}, ${e.registroId ?? null}, ${e.accion},
		${JSON.stringify(e.datos ?? null)}, ${locals.ip}, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
		where changes() > 0
	`);
}
