import { CATEGORIAS, esCategoria, esRol, ROLES } from '#lib/permisos.js';
import { evento } from '#lib/server/auditoria.js';
import { asignaciones, invitaciones } from '#lib/server/db/schema.js';
import { buscarPorToken, siguePendiente } from '#lib/server/invitaciones.js';
import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	const inv = await buscarPorToken(locals.db, params.token);
	if (!inv) error(404, 'Este link de invitación no existe. Revisá que esté completo.');
	return {
		estado: inv.estado,
		email: inv.email,
		rol: esRol(inv.rol) ? ROLES[inv.rol].etiqueta : inv.rol,
		zona: inv.zonaNombre,
		categoria: esCategoria(inv.categoria) ? CATEGORIAS[inv.categoria] : null,
		sesion: locals.usuario ? { email: locals.usuario.email } : null
	};
};

export const actions: Actions = {
	entrar: async ({ locals, request, params }) => {
		const { url } = await locals.auth.api.signInSocial({
			body: { provider: 'google', callbackURL: `/invitacion/${params.token}` },
			headers: request.headers
		});
		if (!url) return fail(500, { mensaje: 'No se pudo abrir Google. Probá de nuevo.' });
		redirect(303, url, { external: ['https://accounts.google.com'] });
	},

	aceptar: async ({ locals, params }) => {
		const usuario = locals.usuario;
		if (!usuario) return fail(401, { mensaje: 'Primero entrá con Google.' });
		const inv = await buscarPorToken(locals.db, params.token);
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
};
