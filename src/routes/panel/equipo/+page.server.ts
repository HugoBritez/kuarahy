import {
	cargarEquipo,
	invitar,
	quitarAsignacion,
	revocarInvitacion
} from '#lib/features/equipo/equipo.server.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => cargarEquipo(locals);

export const actions: Actions = {
	invitar: async ({ locals, request, url }) => invitar(locals, await request.formData(), url.origin),
	revocar: async ({ locals, request }) => revocarInvitacion(locals, await request.formData()),
	quitar: async ({ locals, request }) => quitarAsignacion(locals, await request.formData())
};
