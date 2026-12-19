import {
	cargarLugaresPanel, guardarGrupo, confirmarIntegrante,
	moderarLugarPanel
} from '#lib/features/emergencia/panel-lugares.server.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url, setHeaders }) => {
	setHeaders({ 'cache-control': 'private, no-store' });
	return cargarLugaresPanel(locals, url);
};

export const actions: Actions = {
	confirmar: async ({ locals, request }) => confirmarIntegrante(locals, await request.formData()),
	grupo: async ({ locals, request, url }) => guardarGrupo(locals, await request.formData(), url.origin),
	moderar: async ({ locals, request, url }) =>
		moderarLugarPanel(locals, await request.formData(), url.origin)
};
