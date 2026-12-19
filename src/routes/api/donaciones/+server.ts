import { aportes as a } from '#lib/server/db/schema.js';
import { hashToken, tokenNuevo } from '#lib/shared/server/tokens.server.js';
import { eventoSiCambio } from '#lib/shared/server/auditoria.server.js';
import { cantidadValida, productos, unidades } from '#lib/features/donaciones/inventario.js';
import { puntos } from '#lib/features/donaciones/puntos.server.js';
import { and, eq, desc, lt, sql } from 'drizzle-orm';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

const cookie = 'kuarahy_aportes';
const respuesta = (data: unknown, status = 200) =>
	json(data, { status, headers: { 'cache-control': 'private, no-store' } });
export const GET: RequestHandler = async ({ locals, cookies, url }) => {
	const token = cookies.get(cookie) || tokenNuevo();
	cookies.set(cookie, token, {
		path: '/api/donaciones',
		sameSite: 'lax',
		httpOnly: true,
		secure: url.protocol === 'https:',
		maxAge: 90 * 86400
	});
	return respuesta(
		await locals.db
			.select({
				id: a.id,
				punto: a.punto,
				producto: a.producto,
				cantidad: a.cantidad,
				unidad: a.unidad,
				recibido: a.recibido,
				version: a.version
			})
			.from(a)
			.where(and(eq(a.propietario, await hashToken(token)), eq(a.cancelado, false)))
			.orderBy(desc(a.creado))
	);
};
export const POST: RequestHandler = async ({ request, url, locals, cookies }) => {
	const token = cookies.get(cookie);
	if (request.headers.get('origin') !== url.origin || !token)
		return respuesta('Volvé a abrir Donar para continuar.', 403);
	const f = await request.formData();
	const campo = (k: string) => String(f.get(k) ?? '');
	const propietario = await hashToken(token),
		id = campo('id'),
		cantidad = Number(campo('cantidad')),
		accion = campo('accion');
	const { db } = locals;
	if (!/^[a-f0-9-]{36}$/.test(id)) return respuesta('Revisá el aporte.', 400);
	const audit = eventoSiCambio(db, locals, { objeto: 'aporte', registroId: id, accion });
	if (accion === 'ofrecer') {
		const producto = campo('producto'),
			unidad = campo('unidad'),
			punto = campo('punto');
		if (!Object.hasOwn(productos, producto) || !unidades.includes(unidad) || !cantidadValida(cantidad))
			return respuesta('Elegí un producto, una unidad y una cantidad entera mayor que cero.', 400);
		if (!(await puntos(db)).some((p) => p.id === punto && p.activo))
			return respuesta('El punto ya no recibe aportes.', 409);
		await db.batch([
			db
				.insert(a)
				.values({ id, propietario, punto, producto, unidad, cantidad, categoria: productos[producto] })
				.onConflictDoNothing(),
			audit
		]);
	} else {
		const version = Number(campo('version')),
			cancelado = accion === 'cancelar';
		if (!cancelado && (accion !== 'editar' || !cantidadValida(cantidad)))
			return respuesta('Revisá la cantidad pendiente.', 400);
		const [resultado] = await db.batch([
			db
				.update(a)
				.set({
					cancelado,
					version: version + 1,
					...(cancelado ? {} : { cantidad: sql`${a.recibido} + ${cantidad}` })
				})
				.where(
					and(
						eq(a.id, id),
						eq(a.propietario, propietario),
						eq(a.cancelado, false),
						eq(a.version, version),
						lt(a.recibido, a.cantidad)
					)
				),
			audit
		]);
		if (!resultado.meta.changes)
			return respuesta('El aporte cambió. Revisá la cantidad pendiente.', 409);
	}
	return respuesta(true);
};
