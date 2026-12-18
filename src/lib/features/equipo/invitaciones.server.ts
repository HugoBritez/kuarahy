import { CATEGORIAS, esCategoria, esRol, ROLES } from '#lib/features/permisos/permisos.js';
import { asignaciones } from '#lib/server/db/schema.js';
import { evento } from '#lib/shared/server/auditoria.server.js';
import { error, fail, redirect } from '@sveltejs/kit';
import { and, eq, isNull } from 'drizzle-orm';
import type { Db } from '#lib/server/db/index.js';
import { invitaciones, zonas } from '#lib/server/db/schema.js';
import { hashToken } from '#lib/shared/server/tokens.server.js';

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

/** Lo que muestra la página del link de invitación. */
export async function cargarInvitacion(locals: App.Locals, token: string) {
	const inv = await buscarPorToken(locals.db, token);
	if (!inv) error(404, 'Este link de invitación no existe. Revisá que esté completo.');
	return {
		estado: inv.estado,
		email: inv.email,
		rol: esRol(inv.rol) ? ROLES[inv.rol].etiqueta : inv.rol,
		zona: inv.zonaNombre,
		categoria: esCategoria(inv.categoria) ? CATEGORIAS[inv.categoria] : null,
		sesion: locals.usuario ? { email: locals.usuario.email } : null
	};
}

export type DatosInvitacion = Awaited<ReturnType<typeof cargarInvitacion>>;

/** Acepta la invitación con la sesión actual: crea la asignación y la registra. */
export async function aceptarInvitacion(locals: App.Locals, token: string) {
	const usuario = locals.usuario;
	if (!usuario) return fail(401, { mensaje: 'Primero entrá con Google.' });
	const inv = await buscarPorToken(locals.db, token);
	if (!inv || inv.estado !== 'pendiente') {
		return fail(400, { mensaje: 'Esta invitación ya no está disponible.' });
	}
	if (inv.email !== usuario.email.toLowerCase()) {
		return fail(403, {
			mensaje: `La invitación es para ${inv.email}. Entrá con esa cuenta de Google.`
		});
	}

	const db = locals.db;
	// La asignación usa el mismo id que la invitación: si dos pedidos la
	// aceptan a la vez, el segundo choca con la clave primaria y el batch
	// entero se descarta (D1 lo aplica completo o nada).
	try {
		await db.batch([
			db
				.update(invitaciones)
				.set({ aceptada: new Date().toISOString(), aceptadaPor: usuario.id })
				.where(siguePendiente(inv.id)),
			db.insert(asignaciones).values({
				id: inv.id,
				usuarioId: usuario.id,
				rol: inv.rol,
				zonaK: inv.zonaK,
				categoria: inv.categoria,
				creadoPor: inv.invitadoPor
			}),
			evento(db, locals, {
				objeto: 'invitacion',
				registroId: inv.id,
				accion: 'invitacion.aceptar',
				datos: { rol: inv.rol, zonaK: inv.zonaK, categoria: inv.categoria }
			})
		]);
	} catch {
		return fail(400, { mensaje: 'Esta invitación ya no está disponible.' });
	}
	redirect(303, '/panel');
}
