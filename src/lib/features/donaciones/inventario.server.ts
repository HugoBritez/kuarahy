import { and, eq, desc, lt, inArray, sql, count, sum } from 'drizzle-orm';
import { error } from '@sveltejs/kit';
import {
	aportes as a,
	movimientos as m,
	lugares as l,
	pedidosFamilia as p,
	usuarios
} from '#lib/server/db/schema.js';
import { puede } from '#lib/features/permisos/permisos.js';
import { exigir } from '#lib/features/permisos/permisos.server.js';
import { condicionAlcance } from '#lib/shared/server/alcance.server.js';
import { eventoSiCambio } from '#lib/shared/server/auditoria.server.js';
import { puntos } from './puntos.server';
import { acciones, cambio, cantidadValida, hoy, productos, unidades } from './inventario';

export async function cargar(locals: App.Locals) {
	exigir(locals, 'donaciones.ver');
	const { db, accesos } = locals;
	const alcance = condicionAlcance(accesos, 'donaciones.ver', l.zonaK, m.categoria);
	const [sitios, pendientes, lotes, reservas, pedidos, historial] = await Promise.all([
		puntos(db),
		db
			.select({
				id: a.id,
				punto: a.punto,
				producto: a.producto,
				categoria: a.categoria,
				unidad: a.unidad,
				cantidad: a.cantidad,
				recibido: a.recibido,
				version: a.version,
				creado: a.creado
			})
			.from(a)
			.innerJoin(l, eq(l.id, a.punto))
			.where(
				and(
					condicionAlcance(accesos, 'donaciones.ver', l.zonaK, a.categoria),
					eq(a.cancelado, false),
					lt(a.recibido, a.cantidad)
				)
			)
			.orderBy(a.creado),
		db
			.select({
				lote: m.lote,
				punto: m.punto,
				producto: m.producto,
				categoria: m.categoria,
				unidad: m.unidad,
				vence: m.vence,
				fisico: sum(m.fisico).mapWith(Number),
				reservado: sum(m.reservado).mapWith(Number),
				version: count()
			})
			.from(m)
			.innerJoin(l, eq(l.id, m.punto))
			.where(alcance)
			.groupBy(m.lote, m.punto)
			.having(sql`sum(${m.fisico})>0`)
			.orderBy(sql`${m.vence} is null`, m.vence, m.producto),
		db
			.select({ lote: m.lote, punto: m.punto, pedido: m.pedido, n: sum(m.reservado).mapWith(Number) })
			.from(m)
			.innerJoin(l, eq(l.id, m.punto))
			.where(alcance)
			.groupBy(m.lote, m.punto, m.pedido)
			.having(sql`sum(${m.reservado})>0`),
		db
			.select({ id: p.id, zonaK: p.zonaK, categoria: p.categoria, urgente: p.urgente })
			.from(p)
			.where(
				and(
					condicionAlcance(accesos, 'pedidos.gestionar', p.zonaK, p.categoria),
					inArray(p.estado, ['nuevo', 'alguien_va'])
				)
			)
			.orderBy(desc(p.urgente), desc(p.creado)),
		db
			.select({
				id: m.id,
				punto: m.punto,
				producto: m.producto,
				tipo: m.tipo,
				cantidad: m.cantidad,
				unidad: m.unidad,
				creado: m.creado,
				actor: usuarios.nombre,
				motivo: m.motivo,
				pedido: m.pedido,
				zonaK: l.zonaK,
				categoria: m.categoria
			})
			.from(m)
			.innerJoin(l, eq(l.id, m.punto))
			.innerJoin(usuarios, eq(m.actor, usuarios.id))
			.where(alcance)
			.orderBy(desc(m.creado))
			.limit(100)
	]);
	const usados = new Set([...pendientes, ...lotes, ...historial].map((r) => r.punto));
	return {
		sitios: sitios
			.filter(
				(s) =>
					(s.activo || usados.has(s.id)) &&
					accesos.some((r) => r.permisos.includes('donaciones.ver') && (!r.zonaK || r.zonaK === s.zonaK))
			)
			.map(({ id, nombre, zona, zonaK, activo, queNecesitan }) => ({
				id,
				nombre,
				zona,
				zonaK,
				activo,
				queNecesitan
			})),
		pendientes,
		lotes,
		reservas,
		pedidos,
		historial: historial.map((h) =>
			puede(accesos, 'donaciones.gestionar', h)
				? h
				: { ...h, actor: null, motivo: acciones[h.tipo], pedido: null }
		)
	};
}

export async function registrar(locals: App.Locals, f: FormData) {
	const actor = exigir(locals, 'donaciones.gestionar').id;
	const { db } = locals;
	const campo = (k: string) => String(f.get(k) ?? '').trim();
	const id = campo('id'),
		tipo = campo('tipo'),
		cantidad = Number(campo('cantidad')),
		version = Number(campo('version'));
	if (
		!/^[a-f0-9-]{36}$/.test(id) ||
		(tipo !== 'cancelar' && !cantidadValida(cantidad)) ||
		!Number.isSafeInteger(version)
	)
		error(400, 'Revisá la cantidad.');
	const previo = async () =>
		(
			await db
				.select({ id: m.id })
				.from(m)
				.where(and(eq(m.id, id), eq(m.actor, actor)))
				.limit(1)
		).length > 0;
	if (await previo()) return;
	const sitios = await puntos(db);
	const origen = sitios.find((s) => s.id === campo('punto'));
	if (!origen) error(400, 'Elegí el punto de acopio.');
	const punto = origen.id;
	if (tipo === 'cancelar') {
		const registroId = campo('aporte');
		const [fila] = await db
			.select({ categoria: a.categoria })
			.from(a)
			.where(and(eq(a.id, registroId), eq(a.punto, punto)));
		if (!fila) error(404, 'No encontramos el aporte.');
		exigir(locals, 'donaciones.gestionar', { zonaK: origen.zonaK, categoria: fila.categoria });
		const [resultado] = await db.batch([
			db
				.update(a)
				.set({ cancelado: true, version: version + 1 })
				.where(
					and(
						eq(a.id, registroId),
						eq(a.version, version),
						eq(a.cancelado, false),
						lt(a.recibido, a.cantidad)
					)
				),
			eventoSiCambio(db, locals, { objeto: 'aporte', registroId, accion: 'cancelar' })
		]);
		if (!resultado.meta.changes) error(409, 'El aporte cambió. Revisá los pendientes.');
		return;
	}
	let producto = campo('producto'),
		unidad = campo('unidad'),
		vence = campo('vence') || null,
		lote: string = id;
	let fisico = cantidad,
		reservado = 0,
		pedido: string | null = null,
		aporte: string | null = null;
	let condicion = sql`1`;
	let destino: string | null = null;
	let pedidoActivo = false;
	if (tipo === 'entrada' || tipo === 'recibir') {
		if (!origen.activo) error(409, 'El punto está cerrado.');
		if (
			vence &&
			(!/^\d{4}-\d{2}-\d{2}$/.test(vence) ||
				isNaN(Date.parse(vence)) ||
				new Date(vence).toISOString().slice(0, 10) !== vence ||
				vence < hoy())
		)
			error(400, 'Revisá el vencimiento.');
		if (tipo === 'recibir') {
			aporte = campo('aporte');
			const [r] = await db
				.select()
				.from(a)
				.where(and(eq(a.id, aporte), eq(a.punto, punto)));
			if (!r) error(404, 'No encontramos el aporte.');
			({ producto, unidad } = r);
			condicion = sql`changes()>0`;
		}
	} else {
		lote = campo('lote');
		const [r] = await db
			.select({
				producto: m.producto,
				unidad: m.unidad,
				vence: m.vence,
				fisico: sum(m.fisico).mapWith(Number),
				reservado: sum(m.reservado).mapWith(Number),
				version: count(),
				reserva: sql<number>`sum(case when pedido=${campo('pedido')} then reservado else 0 end)`
			})
			.from(m)
			.where(and(eq(m.lote, lote), eq(m.punto, punto)))
			.groupBy(m.lote);
		if (!r || !r.fisico) error(409, 'Este lote ya no tiene existencias.');
		({ producto, unidad, vence } = r);
		if (['reservar', 'liberar', 'entregar', 'distribuir'].includes(tipo)) {
			pedido = campo('pedido');
			const [solicitud] = await db
				.select({ zonaK: p.zonaK, categoria: p.categoria, estado: p.estado })
				.from(p)
				.where(eq(p.id, pedido));
			if (
				!solicitud ||
				solicitud.zonaK !== origen.zonaK ||
				(tipo !== 'liberar' && !['nuevo', 'alguien_va'].includes(solicitud.estado))
			)
				error(400, 'Elegí un pedido activo de esta zona.');
			exigir(locals, 'pedidos.gestionar', solicitud);
			pedidoActivo = tipo !== 'liberar';
		}
		if (tipo === 'trasladar') {
			const d = sitios.find((s) => s.id === campo('destino') && s.activo && s.id !== punto);
			if (!d) error(400, 'Elegí otro punto.');
			exigir(locals, 'donaciones.gestionar', { zonaK: d.zonaK, categoria: productos[producto] });
			destino = d.id;
		}
		const delta = cambio(tipo, cantidad, r, r.reserva);
		if (!delta) error(409, 'Revisá el saldo, la reserva y el vencimiento.');
		[fisico, reservado] = delta;
		// El saldo se validó sobre esta versión. D1 serializa el lote de sentencias.
		condicion = sql`(select count(*) from movimientos where lote=${lote} and punto=${punto})=${version}`;
		if (pedidoActivo)
			condicion = sql`${condicion} and exists(select 1 from pedidos_familia where id=${pedido} and estado in ('nuevo','alguien_va'))`;
		// Validar la versión leída también, para impedir versiones futuras.
		if (r.version !== version) error(409, 'El inventario cambió. Actualizá e intentá de nuevo.');
	}
	if (!Object.hasOwn(productos, producto) || !unidades.includes(unidad))
		error(400, 'Revisá el producto y la unidad.');
	const categoria = productos[producto];
	exigir(locals, 'donaciones.gestionar', { zonaK: origen.zonaK, categoria });
	if (
		campo('motivo').length > 100 ||
		(['sumar', 'restar', 'perdida'].includes(tipo) && !campo('motivo'))
	)
		error(400, 'Indicá el motivo.');
	const motivo = campo('motivo') || acciones[tipo];
	const asiento = (
		clave: string,
		sitio: string,
		accion: string,
		delta: number,
		guard: typeof condicion
	) =>
		db.insert(m).select(sql`
		select ${clave},${lote},${sitio},${producto},${categoria},${unidad},${vence},${accion},${cantidad},${delta},${reservado},
		${pedido},${aporte},${motivo},${actor},strftime('%Y-%m-%dT%H:%M:%fZ','now') where ${guard}`);
	const guardar = asiento(id, punto, tipo, fisico, condicion);
	const audit = eventoSiCambio(db, locals, {
		objeto: 'inventario',
		registroId: id,
		accion: tipo,
		datos: { punto, destino, cantidad, producto, unidad, pedido, aporte }
	});
	try {
		const resultado = aporte
			? await db.batch([
					db
						.update(a)
						.set({ recibido: sql`${a.recibido}+${cantidad}`, version: version + 1 })
						.where(
							and(
								eq(a.id, aporte),
								eq(a.version, version),
								eq(a.cancelado, false),
								sql`${a.recibido}+${cantidad}<=${a.cantidad}`
							)
						),
					guardar,
					audit
				])
			: destino
				? await db.batch([
						guardar,
						asiento(id + '-in', destino, 'traslado', cantidad, sql`changes()>0`),
						audit
					])
				: await db.batch([guardar, audit]);
		if (!resultado[0].meta.changes && !(await previo()))
			error(409, 'El saldo cambió. Actualizá para ver lo disponible.');
	} catch (e) {
		if (!(await previo())) throw e;
	}
}
