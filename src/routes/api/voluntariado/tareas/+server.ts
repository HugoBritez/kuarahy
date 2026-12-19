import { json } from '@sveltejs/kit';
import { accesoVoluntario } from '#lib/features/voluntarios/acceso.server.js';
import { cargarMisTareas, responderTarea } from '#lib/features/tareas/tareas-voluntario.server.js';
import type { RequestHandler } from './$types';

const privado = { 'cache-control': 'private, no-store' };

export const GET: RequestHandler = async ({ locals, cookies }) => {
	const { condicion } = await accesoVoluntario(locals, cookies);
	const tareas = condicion ? await cargarMisTareas(locals, condicion) : null;
	return json({ tareas }, { status: tareas ? 200 : 401, headers: privado });
};

export const POST: RequestHandler = async ({ locals, cookies, request, url }) => {
	if (request.headers.get('origin') !== url.origin) return json({ error: 'Origen no permitido.' }, { status: 403, headers: privado });
	const { condicion } = await accesoVoluntario(locals, cookies);
	if (!condicion) return json({ error: 'Tu sesión venció. Volvé a entrar desde Ayudar.' }, { status: 401, headers: privado });
	const r = await responderTarea(locals, condicion, await request.formData());
	return json(r, { status: r.status, headers: privado });
};
