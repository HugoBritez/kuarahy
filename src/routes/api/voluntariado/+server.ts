import { esCategoria } from '#lib/features/permisos/permisos.js';
import { evento } from '#lib/shared/server/auditoria.server.js';
import { json } from '@sveltejs/kit';
import { leerTransporte } from '#lib/features/voluntarios/transporte.js';
import { and, eq, isNull } from 'drizzle-orm';
import { gruposWhatsapp, voluntarios as v, zonas } from '#lib/server/db/schema.js';
import { accesoVoluntario, salir } from '#lib/features/voluntarios/acceso.server.js';
import { DISPONIBILIDADES } from '#lib/features/voluntarios/voluntarios.js';
import type { RequestHandler } from './$types';

const respuesta = (datos: unknown, status = 200) => json(datos, {
	status, headers: { 'cache-control': 'private, no-store' }
});

export const GET: RequestHandler = async ({ locals, cookies, url }) => {
	const { condicion, vinculada, baja } = await accesoVoluntario(locals, cookies);
	const resultado = (perfil: unknown) => respuesta(url.searchParams.has('estado')
		? { perfil, vinculada, baja, nombreCuenta: locals.usuario?.nombre ?? null, cuenta: locals.usuario?.email ?? null, equipo: !!locals.accesos.length }
		: perfil);
	if (!condicion) return resultado(null);
	const [perfil] = await locals.db.select({
		...(url.searchParams.has('estado') ? {
			zonaK: v.zonaK, grupoId: v.grupoId, estado: v.estado, grupo: gruposWhatsapp.nombre, telefono: v.telefono, tieneVehiculo: v.tieneVehiculo, radioKm: v.radioKm
		} : {}),
		nombre: v.nombre, zona: zonas.nombre, categorias: v.categorias, disponibilidad: v.disponibilidad
	}).from(v).innerJoin(zonas, eq(v.zonaK, zonas.k))
		.leftJoin(gruposWhatsapp, eq(gruposWhatsapp.id, v.grupoId)).where(condicion).limit(1);
	return resultado(perfil ?? null);
};

export const POST: RequestHandler = async ({ locals, request, cookies, url }) => {
	if (request.headers.get('origin') !== url.origin) return respuesta(null, 403);
	const datos = await request.formData();
	switch (datos.get('accion')) {
		case 'vincular': {
			if (!locals.usuario) return respuesta(null, 401);
			const { condicion, vinculada } = await accesoVoluntario(locals, cookies);
			if (!condicion || vinculada) return respuesta(null, 409);
			const [fila] = await locals.db.update(v).set({
				usuarioId: locals.usuario.id, sesionHash: null, sesionHasta: null
			}).where(condicion).returning({ id: v.id });
			if (!fila) return respuesta(null, 409);
			await salir(locals, cookies);
			return respuesta(null);
		}
		case 'salir':
			if (locals.usuario) await locals.auth.api.signOut({ headers: request.headers });
			else await salir(locals, cookies);
			return respuesta(null);
		case 'dejarEquipo':
		case 'equipo': {
			const { condicion } = await accesoVoluntario(locals, cookies);
			if (!condicion) return respuesta(null, 401);
			const anterior = String(datos.get('anterior') ?? '');
			const dejar = datos.get('accion') === 'dejarEquipo';
			const grupoId = dejar ? null : String(datos.get('grupoId') ?? '');
			if (dejar ? !anterior : !grupoId || grupoId === anterior) return respuesta(null, 409);
			const origen = anterior ? eq(v.grupoId, anterior) : isNull(v.grupoId);
			const [perfil] = await locals.db.select({ id: v.id, zonaK: v.zonaK, categoria: v.categoria, categorias: v.categorias })
				.from(v).where(and(condicion, origen)).limit(1);
			if (!perfil) return respuesta(null, 409);
			let categoria = perfil.categoria;
			if (grupoId) {
				const [g] = await locals.db.select({ zonaK: gruposWhatsapp.zonaK, categoria: gruposWhatsapp.categoria })
					.from(gruposWhatsapp).where(and(eq(gruposWhatsapp.id, grupoId), eq(gruposWhatsapp.oculto, false))).limit(1);
				if (!g) return respuesta(null, 404);
				if (g.zonaK && g.zonaK !== perfil.zonaK) return respuesta(null, 409);
				categoria = g.categoria ?? perfil.categoria;
				if (!esCategoria(categoria) || (categoria !== perfil.categoria && datos.get('nuevaArea') !== categoria))
					return respuesta(null, 409);
			}
			const [fila] = await locals.db.update(v).set({
				grupoId, categoria, categorias: [categoria, ...perfil.categorias.filter(c => c !== categoria)],
				estado: 'pendiente', actualizado: new Date().toISOString()
			}).where(and(condicion, eq(v.id, perfil.id), origen, eq(v.categoria, perfil.categoria),
				eq(v.zonaK, perfil.zonaK))).returning({ id: v.id });
			if (!fila) return respuesta(null, 409);
			await evento(locals.db, locals, { objeto: 'voluntario', registroId: fila.id,
				accion: dejar ? 'voluntario.dejar_equipo' : 'voluntario.equipo',
				datos: { grupoId, grupoAnterior: anterior || null, anterior: perfil.categoria, categoria } });
			return respuesta(null);
		}
		case 'vehiculo': {
			const { condicion } = await accesoVoluntario(locals, cookies);
			if (!condicion) return respuesta(null, 401);
			const [perfil] = await locals.db.select({ id: v.id, zonaK: v.zonaK, lat: zonas.lat, lng: zonas.lng })
				.from(v).innerJoin(zonas, eq(zonas.k, v.zonaK)).where(condicion).limit(1);
			if (!perfil) return respuesta(null, 401);
			if (datos.get('zonaK') !== perfil.zonaK) return respuesta(null, 409);
			const transporte = leerTransporte(datos, perfil);
			if (!transporte.datos) return respuesta(null, 400);
			const [fila] = await locals.db.update(v).set({
				...transporte.datos, tieneVehiculo: true, actualizado: new Date().toISOString()
			}).where(and(condicion, eq(v.id, perfil.id), eq(v.zonaK, perfil.zonaK))).returning({ id: v.id });
			return respuesta(null, fila ? 200 : 409);
		}
		case 'disponibilidad': {
			const { condicion } = await accesoVoluntario(locals, cookies);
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
