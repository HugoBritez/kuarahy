import { asignarDesdeInicio, cargarInicio, guardarSituacionOficial } from '#lib/features/panel/panel.server.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => cargarInicio(locals);

export const actions: Actions = {
	asignar: async ({ locals, request }) => asignarDesdeInicio(locals, await request.formData()),
	situacion: async ({ locals, request, url }) =>
		guardarSituacionOficial(locals, await request.formData(), url.origin)
};
