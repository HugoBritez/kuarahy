import {
	cargarLugaresPanel,
	moderarLugarPanel
} from '#lib/features/emergencia/panel-lugares.server.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => cargarLugaresPanel(locals, url);

export const actions: Actions = {
	moderar: async ({ locals, request, url }) =>
		moderarLugarPanel(locals, await request.formData(), url.origin)
};
