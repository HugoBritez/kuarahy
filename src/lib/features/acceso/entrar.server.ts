import { redirect } from '@sveltejs/kit';

/** Solo rutas internas: que nadie arme un link que mande a otro sitio después de entrar. */
export function destinoSeguro(valor: string | null) {
	return valor?.startsWith('/') && !valor.startsWith('//') ? valor : '/panel';
}

const ERRORES: Record<string, string> = {
	sin_invitacion:
		'Para entrar necesitás una invitación del equipo coordinador. Pedile a un administrador que te mande el link.',
	FORBIDDEN: 'Tu cuenta está dada de baja. Si es un error, avisale a un administrador.'
};

export function cargarEntrar(locals: App.Locals, url: URL) {
	if (locals.usuario) redirect(303, destinoSeguro(url.searchParams.get('volver')));
	const codigo = url.searchParams.get('error');
	return {
		error: codigo ? (ERRORES[codigo] ?? 'No se pudo iniciar sesión. Probá de nuevo.') : null
	};
}

/** Manda a la pantalla de Google; al volver, Better Auth redirige a `volverA`. */
export async function irAGoogle(locals: App.Locals, request: Request, volverA: string) {
	const { url } = await locals.auth.api.signInSocial({
		body: { provider: 'google', callbackURL: volverA },
		headers: request.headers
	});
	if (!url) redirect(303, '/entrar?error=google');
	redirect(303, url, { external: ['https://accounts.google.com'] });
}

export async function salir(locals: App.Locals, request: Request) {
	await locals.auth.api.signOut({ headers: request.headers });
	redirect(303, '/');
}
