import { zonas } from '#lib/server/db/schema.js';
import { redirect } from '@sveltejs/kit';
import { inArray } from 'drizzle-orm';

/** Todo lo que está bajo /panel exige sesión. Cada página además exige su permiso. */
export function cargarPanel(locals: App.Locals, url: URL) {
	if (!locals.usuario) redirect(303, `/entrar?volver=${encodeURIComponent(url.pathname)}`);
	// Los accesos no son secretos: el navegador los usa solo para mostrar u ocultar.
	return { usuario: locals.usuario, accesos: locals.accesos };
}

export type DatosPanel = ReturnType<typeof cargarPanel>;

/** Inicio del panel: los permisos de la persona, con el nombre de cada zona. */
export async function cargarInicio(locals: App.Locals) {
	const claves = [...new Set(locals.accesos.flatMap((a) => (a.zonaK ? [a.zonaK] : [])))];
	const filas = claves.length
		? await locals.db
				.select({ k: zonas.k, nombre: zonas.nombre })
				.from(zonas)
				.where(inArray(zonas.k, claves))
		: [];
	return { nombresZona: Object.fromEntries(filas.map((z) => [z.k, z.nombre])) };
}

export type DatosInicio = Awaited<ReturnType<typeof cargarInicio>>;
