import { redirect } from '@sveltejs/kit';
import { building } from '$app/env';
import { crearAuth } from '#lib/features/acceso/auth.server.js';
import { getDb } from '#lib/server/db/index.js';
import { resolverAccesos } from '#lib/features/permisos/permisos.server.js';
import type { Handle } from '@sveltejs/kit/hooks';
import { svelteKitHandler } from 'better-auth/svelte-kit';
import { env } from 'cloudflare:workers';

export const handle: Handle = async ({ event, resolve }) => {
	if (building) return resolve(event);
	const db = getDb(env.DB);
	const auth = crearAuth(env, db, event.url.origin);
	event.locals.db = db;
	event.locals.auth = auth;
	event.locals.ip = event.request.headers.get('cf-connecting-ip');
	event.locals.usuario = null;
	event.locals.accesos = [];

	const sesion = await auth.api.getSession({ headers: event.request.headers });
	if (sesion && sesion.user.activo !== false) {
		const { id, name, email, image } = sesion.user;
		event.locals.usuario = { id, nombre: name, email, imagen: image ?? null };
		event.locals.accesos = await resolverAccesos(db, id);
	}

	// Una cuenta de voluntariado no da acceso a ninguna ruta del panel.
	if (event.locals.usuario && !event.locals.accesos.length &&
		(event.route.id === '/panel' || event.route.id?.startsWith('/panel/'))) {
		redirect(303, '/?ayudar=sin-rol');
	}

	// Las rutas /api/auth/* las atiende Better Auth; el resto, SvelteKit.
	return svelteKitHandler({ event, resolve, auth, building });
};
