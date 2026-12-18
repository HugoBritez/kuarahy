import { zonas } from '#lib/server/db/schema.js';
import { inArray } from 'drizzle-orm';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const claves = [...new Set(locals.accesos.flatMap((a) => (a.zonaK ? [a.zonaK] : [])))];
	const filas = claves.length
		? await locals.db.select({ k: zonas.k, nombre: zonas.nombre }).from(zonas).where(inArray(zonas.k, claves))
		: [];
	return { nombresZona: Object.fromEntries(filas.map((z) => [z.k, z.nombre])) };
};
