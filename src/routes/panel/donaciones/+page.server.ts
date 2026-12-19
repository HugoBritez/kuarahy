import { cargar, registrar } from '#lib/features/donaciones/inventario.server.js';
import type { PageServerLoad, Actions } from './$types';
import { fail, isHttpError } from '@sveltejs/kit';

export const load: PageServerLoad = ({ locals }) => cargar(locals);
export const actions: Actions = {
	default: async ({ locals, request }) => {
		try {
			await registrar(locals, await request.formData());
			return { ok: true };
		} catch (e) {
			if (isHttpError(e)) return fail(e.status, { mensaje: e.body.message });
			throw e;
		}
	}
};
