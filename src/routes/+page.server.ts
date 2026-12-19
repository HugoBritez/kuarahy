import { redirect } from '@sveltejs/kit';
import { version } from '$app/env';
import {
	cargarEmergenciaPublica,
	crearLugarPublico,
	crearOrganizacionPublica,
	registrarNovedad,
	registrarSigueIgual,
	registrarVoyAIr
} from '#lib/features/emergencia/emergencia.server.js';
import { crearPedidoFamiliaPublico } from '#lib/features/pedidos/pedidos.server.js';
import { inscribirVoluntarioPublico } from '#lib/features/voluntarios/voluntarios.server.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url, setHeaders }) => {
	// Caché en el borde para visitantes públicos sin sesión activa.
	if (!locals.usuario) {
		setHeaders({
			'x-kuarahy-public': version,
			'cache-control': 'public, max-age=60, s-maxage=90, stale-while-revalidate=120'
		});
	}
	return cargarEmergenciaPublica(locals.db, url.origin);
};

export const actions: Actions = {
	googleVoluntario: async ({ locals, request }) => {
		const { url } = await locals.auth.api.signInSocial({
			body: { provider: 'google', callbackURL: '/?ayudar=google', errorCallbackURL: '/?ayudar=error' },
			headers: request.headers
		});
		if (!url) redirect(303, '/?ayudar=error');
		redirect(303, url, { external: ['https://accounts.google.com'] });
	},
	voyAIr: async ({ locals, request, cookies, url }) => {
		let huella = cookies.get('kuarahy_huella');
		if (!huella) {
			huella = crypto.randomUUID();
			cookies.set('kuarahy_huella', huella, {
				path: '/',
				httpOnly: true,
				sameSite: 'lax',
				secure: url.protocol === 'https:',
				maxAge: 60 * 60 * 24 * 30
			});
		}
		return registrarVoyAIr(locals, await request.formData(), huella, url.origin);
	},
	sigueIgual: async ({ locals, request, url }) =>
		registrarSigueIgual(locals, await request.formData(), url.origin),
	contarNovedad: async ({ locals, request, url }) =>
		registrarNovedad(locals, await request.formData(), url.origin),
	cargarLugar: async ({ locals, request, url }) =>
		crearLugarPublico(locals, await request.formData(), url.origin),
	cargarOrg: async ({ locals, request, url }) =>
		crearOrganizacionPublica(locals, await request.formData(), url.origin),
	inscribirVoluntario: async ({ locals, request, cookies, url }) =>
		inscribirVoluntarioPublico(locals, await request.formData(), { cookies, url }),
	pedirAyudaFamilia: async ({ locals, request }) =>
		crearPedidoFamiliaPublico(locals, await request.formData())
};
