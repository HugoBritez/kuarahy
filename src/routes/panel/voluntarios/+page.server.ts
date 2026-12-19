import {
	actualizarVoluntarioPanel,
	cargarVoluntariosPanel
} from '#lib/features/voluntarios/voluntarios.server.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url, setHeaders }) => {
	setHeaders({ 'cache-control': 'private, no-store' });
	return cargarVoluntariosPanel(locals, url);
};

export const actions: Actions = {
	actualizar: async ({ locals, request }) =>
		actualizarVoluntarioPanel(locals, await request.formData())
};
