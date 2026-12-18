import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

/** Todo lo que está bajo /panel exige sesión. Cada página además exige su permiso. */
export const load: LayoutServerLoad = ({ locals, url }) => {
	if (!locals.usuario) redirect(303, `/entrar?volver=${encodeURIComponent(url.pathname)}`);
	// Los accesos no son secretos: el navegador los usa solo para mostrar u ocultar.
	return { usuario: locals.usuario, accesos: locals.accesos };
};
