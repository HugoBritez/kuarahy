import type { Db } from '#lib/server/db/index.js';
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
