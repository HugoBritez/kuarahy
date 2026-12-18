import { and, eq, isNull } from 'drizzle-orm';
import type { Db } from './db';
import { invitaciones, zonas } from './db/schema';
import { hashToken } from './tokens';

export type EstadoInvitacion = 'pendiente' | 'vencida' | 'aceptada' | 'revocada';

/** Busca una invitación por el token del link. null si no existe. */
export async function buscarPorToken(db: Db, token: string) {
	const [fila] = await db
		.select({
			id: invitaciones.id,
			email: invitaciones.email,
			rol: invitaciones.rol,
			zonaK: invitaciones.zonaK,
			zonaNombre: zonas.nombre,
			categoria: invitaciones.categoria,
			invitadoPor: invitaciones.invitadoPor,
			expira: invitaciones.expira,
			aceptada: invitaciones.aceptada,
			revocada: invitaciones.revocada
		})
		.from(invitaciones)
		.leftJoin(zonas, eq(zonas.k, invitaciones.zonaK))
		.where(eq(invitaciones.tokenHash, await hashToken(token)))
		.limit(1);
	if (!fila) return null;
	const estado: EstadoInvitacion = fila.aceptada
		? 'aceptada'
		: fila.revocada
			? 'revocada'
			: fila.expira <= new Date().toISOString()
				? 'vencida'
				: 'pendiente';
	return { ...fila, estado };
}

/** Condición SQL de "sigue pendiente", para que dos aceptaciones a la vez no pasen las dos. */
export function siguePendiente(id: string) {
	return and(eq(invitaciones.id, id), isNull(invitaciones.aceptada), isNull(invitaciones.revocada));
}
