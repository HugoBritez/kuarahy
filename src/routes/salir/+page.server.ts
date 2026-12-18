import { salir } from '#lib/features/acceso/entrar.server.js';
import { redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => redirect(303, '/');

export const actions: Actions = {
	default: ({ locals, request }) => salir(locals, request)
};
