import { irAGoogle } from '#lib/features/acceso/entrar.server.js';
import { aceptarInvitacion, cargarInvitacion } from '#lib/features/equipo/invitaciones.server.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, params }) => cargarInvitacion(locals, params.token);

export const actions: Actions = {
	entrar: ({ locals, request, params }) => irAGoogle(locals, request, `/invitacion/${params.token}`),
	aceptar: ({ locals, params }) => aceptarInvitacion(locals, params.token)
};
