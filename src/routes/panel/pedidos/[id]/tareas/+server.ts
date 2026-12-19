import { json } from '@sveltejs/kit';
import { cargarTareasPedido, operarTarea } from '#lib/features/tareas/tareas.server.js';
import type { RequestHandler } from './$types';

const privado = { 'cache-control': 'private, no-store' };

export const GET: RequestHandler = async ({ locals, params }) =>
	json(await cargarTareasPedido(locals, params.id), { headers: privado });

export const POST: RequestHandler = async ({ locals, params, request, url }) => {
	if (request.headers.get('origin') !== url.origin) return json({ error: 'Origen no permitido.' }, { status: 403, headers: privado });
	const r = await operarTarea(locals, params.id, await request.formData());
	return json(r, { status: r.ok ? 200 : r.status, headers: privado });
};
