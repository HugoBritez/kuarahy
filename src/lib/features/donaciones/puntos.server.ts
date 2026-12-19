import { lugares as l, zonas } from '#lib/server/db/schema.js';
import { eq, sql } from 'drizzle-orm';
import type { Db } from '#lib/server/db/index.js';
import { esPunto } from './inventario';

export async function puntos(db: Db) {
	const filas = await db
		.select({
			id: l.id,
			nombre: l.nombre,
			zonaK: l.zonaK,
			zona: zonas.nombre,
			tipoK: l.tipoK,
			queNecesitan: l.queNecesitan,
			estado: l.estado,
			oculto: l.oculto,
			ultima: sql<
				string | null
			>`(select estado_k from novedades where lugar_id = ${l.id} order by creado desc,id desc limit 1)`
		})
		.from(l)
		.leftJoin(zonas, eq(l.zonaK, zonas.k))
		.orderBy(l.nombre);
	return filas.map((l) => ({
		...l,
		activo:
			!l.oculto && l.estado === 'activo' && !['cerrado', 'ya_no'].includes(l.ultima ?? '') && esPunto(l)
	}));
}
