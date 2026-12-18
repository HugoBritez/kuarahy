import { cargarEntrar, destinoSeguro, irAGoogle } from '#lib/features/acceso/entrar.server.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => cargarEntrar(locals, url);

export const actions: Actions = {
	google: ({ locals, request, url }) =>
		irAGoogle(locals, request, destinoSeguro(url.searchParams.get('volver')))
};
