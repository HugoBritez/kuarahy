import { json } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { voluntarios as v, zonas } from '#lib/server/db/schema.js';
import { condicionSesion, salir } from '#lib/features/voluntarios/acceso.server.js';
import { DISPONIBILIDADES } from '#lib/features/voluntarios/voluntarios.js';
import type { RequestHandler } from './$types';

const respuesta = (datos: unknown, status = 200) => json(datos, {
	status, headers: { 'cache-control': 'private, no-store' }
});

export const GET: RequestHandler = async ({ locals, cookies }) => {
	const condicion = await condicionSesion(cookies);
	if (!condicion) return respuesta(null);
	const [perfil] = await locals.db.select({
		nombre: v.nombre, zona: zonas.nombre, categorias: v.categorias, disponibilidad: v.disponibilidad
	}).from(v).innerJoin(zonas, eq(v.zonaK, zonas.k)).where(condicion).limit(1);
	return respuesta(perfil ?? null);
};

export const POST: RequestHandler = async ({ locals, request, cookies, url }) => {
	if (request.headers.get('origin') !== url.origin) return respuesta(null, 403);
	const datos = await request.formData();
	switch (datos.get('accion')) {
		case 'salir':
			await salir(locals, cookies);
			return respuesta(null);
		case 'disponibilidad': {
			const condicion = await condicionSesion(cookies);
			if (!condicion) return respuesta(null, 401);
			const disponibilidad = DISPONIBILIDADES.find(d => d === datos.get('disponibilidad'));
			if (!disponibilidad) return respuesta(null, 400);
			const [fila] = await locals.db.update(v).set({ disponibilidad, actualizado: new Date().toISOString() })
				.where(condicion).returning({ id: v.id });
			return respuesta(null, fila ? 200 : 401);
		}
		default: return respuesta(null, 400);
	}
};
