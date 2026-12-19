import type { Acceso, Permiso } from '#lib/features/permisos/permisos.js';
import { and, eq, or, sql, type SQL } from 'drizzle-orm';
import type { SQLiteColumn } from 'drizzle-orm/sqlite-core';

/**
 * Construye el filtro SQL de alcance (zona + categoría) a partir de las
 * asignaciones de la persona para un permiso dado.
 *
 * - Si algún acceso con ese permiso tiene `zonaK === null` y `categoria === null`,
 *   cubre todo (`undefined` = sin restricción extra).
 * - Si no tiene ningún acceso con ese permiso, devuelve `sql\`0\`` (cero filas).
 */
export function condicionAlcance(
	accesos: readonly Acceso[],
	permiso: Permiso,
	colZona: SQLiteColumn,
	colCategoria?: SQLiteColumn
): SQL | undefined {
	const validos = accesos.filter((a) => a.permisos.includes(permiso));
	if (validos.length === 0) return sql`0`;

	const clausulas: SQL[] = [];
	for (const a of validos) {
		const partes: SQL[] = [];
		if (a.zonaK !== null) partes.push(eq(colZona, a.zonaK));
		if (colCategoria && a.categoria !== null) partes.push(eq(colCategoria, a.categoria));
		if (partes.length === 0) {
			// Alcance global para este permiso: no hace falta filtrar filas.
			return undefined;
		}
		clausulas.push(partes.length === 1 ? partes[0]! : and(...partes)!);
	}

	return clausulas.length === 1 ? clausulas[0] : or(...clausulas);
}

/** Zonas permitidas para poblar selectores de filtro en el panel. 'todas' o lista de claves. */
export function zonasPermitidas(accesos: readonly Acceso[], permiso: Permiso): 'todas' | string[] {
	const validos = accesos.filter((a) => a.permisos.includes(permiso));
	if (validos.some((a) => a.zonaK === null)) return 'todas';
	return [...new Set(validos.flatMap((a) => (a.zonaK ? [a.zonaK] : [])))];
}

/** Categorías permitidas para poblar selectores de filtro en el panel. 'todas' o lista de claves. */
export function categoriasPermitidas(
	accesos: readonly Acceso[],
	permiso: Permiso
): 'todas' | string[] {
	const validos = accesos.filter((a) => a.permisos.includes(permiso));
	if (validos.some((a) => a.categoria === null)) return 'todas';
	return [...new Set(validos.flatMap((a) => (a.categoria ? [a.categoria] : [])))];
}
