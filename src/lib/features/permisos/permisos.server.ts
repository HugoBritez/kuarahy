import { error } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import {
	type Acceso,
	type Alcance,
	esRol,
	type Permiso,
	puede,
	ROLES
} from './permisos';
import type { Db } from '#lib/server/db/index.js';
import { asignaciones, usuarios } from '#lib/server/db/schema.js';

/**
 * Lo que puede hacer una persona: una entrada por asignación. Quien está dado
 * de baja no puede nada. Una asignación con un rol que ya no existe en el
 * código se ignora (no da permisos).
 */
export async function resolverAccesos(db: Db, usuarioId: string): Promise<Acceso[]> {
	const filas = await db
		.select({ rol: asignaciones.rol, zonaK: asignaciones.zonaK, categoria: asignaciones.categoria })
		.from(asignaciones)
		.innerJoin(usuarios, eq(usuarios.id, asignaciones.usuarioId))
		.where(and(eq(asignaciones.usuarioId, usuarioId), eq(usuarios.activo, true)));
	return filas.flatMap((f) =>
		esRol(f.rol)
			? [{ rol: f.rol, zonaK: f.zonaK, categoria: f.categoria, permisos: ROLES[f.rol].permisos }]
			: []
	);
}

/** Corta con 401 si no hay sesión. Devuelve la persona. */
export function exigirSesion(locals: App.Locals) {
	if (!locals.usuario) error(401, 'Tenés que iniciar sesión.');
	if (!locals.accesos.length) error(403, 'Necesitás un rol de coordinación.');
	return locals.usuario;
}

/**
 * La regla de verdad. Va en el servidor, antes de leer o escribir, y vale
 * igual para una página, una acción de formulario o un endpoint. Con `donde`,
 * el permiso tiene que cubrir esa zona y categoría.
 */
export function exigir(locals: App.Locals, permiso: Permiso, donde?: Partial<Alcance>) {
	const usuario = exigirSesion(locals);
	if (!puede(locals.accesos, permiso, donde)) {
		error(403, 'Tu rol no permite hacer esto. Pedile a un administrador que te lo cambie.');
	}
	return usuario;
}
