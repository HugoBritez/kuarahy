import { redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

/** Solo rutas internas: que nadie arme un link que mande a otro sitio después de entrar. */
function destino(valor: string | null) {
	return valor?.startsWith('/') && !valor.startsWith('//') ? valor : '/panel';
}

const ERRORES: Record<string, string> = {
	sin_invitacion:
		'Para entrar necesitás una invitación del equipo coordinador. Pedile a un administrador que te mande el link.',
	FORBIDDEN: 'Tu cuenta está dada de baja. Si es un error, avisale a un administrador.'
};

export const load: PageServerLoad = ({ locals, url }) => {
	if (locals.usuario) redirect(303, destino(url.searchParams.get('volver')));
	const codigo = url.searchParams.get('error');
	return {
		error: codigo ? (ERRORES[codigo] ?? 'No se pudo iniciar sesión. Probá de nuevo.') : null
	};
};

export const actions: Actions = {
	google: async ({ locals, request, url }) => {
		const { url: google } = await locals.auth.api.signInSocial({
			body: { provider: 'google', callbackURL: destino(url.searchParams.get('volver')) },
			headers: request.headers
		});
		if (!google) redirect(303, '/entrar?error=google');
		redirect(303, google, { external: ['https://accounts.google.com'] });
	}
};
