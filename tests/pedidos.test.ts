import { Database } from 'bun:sqlite';
import { expect, test } from 'bun:test';
import { drizzle } from 'drizzle-orm/bun-sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { actualizarPedidoPanel, cargarHistorialPedido, cargarPedidosPanel } from '../src/lib/features/pedidos/pedidos.server';

test('asigna, reasigna y cierra un pedido con motivo dentro del alcance', async () => {
	const sqlite = new Database(':memory:');
	try {
		for (const file of readdirSync('drizzle').filter(f => f.endsWith('.sql')).sort()) {
			sqlite.exec(readFileSync('drizzle/' + file, 'utf8'));
		}
		sqlite.exec("INSERT INTO zonas (k,nombre,grupo,lat,lng) VALUES ('prueba','Prueba','Central',-25,-57)");
		sqlite.exec("INSERT INTO usuarios (id,nombre,email) VALUES ('coord','Coordinación','coord@example.invalid')");
		sqlite.exec("INSERT INTO pedidos_familia (id,zona_k,categoria,nombre_contacto,telefono_contacto,descripcion,consentimiento) VALUES ('p','prueba','logistica','Ejemplo','000000000','Pedido de prueba',1)");
		const db = Object.assign(drizzle(sqlite), {
			batch: (queries: { run: () => unknown }[]) => sqlite.transaction(() => queries.map(q => q.run()))()
		});
		const locals = {
			db, ip: null, usuario: { id: 'coord', nombre: 'Coordinación' },
			accesos: [{ rol: 'coordinador_zona', permisos: ['pedidos.ver', 'pedidos.gestionar'], zonaK: 'prueba', categoria: 'logistica' }]
		} as unknown as App.Locals;
		const guardar = (estado: string, responsable: string, motivo = '') => {
			const form = new FormData();
			for (const [k, v] of Object.entries({ id: 'p', estado, responsable, motivo })) form.set(k, v);
			return actualizarPedidoPanel(locals, form);
		};
		expect(await guardar('alguien_va', '')).toMatchObject({ status: 400 });
		expect(await guardar('alguien_va', 'Equipo A')).toMatchObject({ ok: true });
		expect(await guardar('alguien_va', 'Equipo B')).toMatchObject({ ok: true });
		expect(await guardar('resuelto', 'Equipo B')).toMatchObject({ status: 400 });
		expect(await guardar('resuelto', 'Equipo B', 'Entrega confirmada.')).toMatchObject({ ok: true });
		const historial = await cargarHistorialPedido(locals, 'p');
		expect(historial?.map(c => c.responsable)).toEqual(['Equipo B', 'Equipo B', 'Equipo A']);
		expect(historial?.[0]).toMatchObject({ estado: 'resuelto', autor: 'Coordinación', motivo: 'Entrega confirmada.' });
		const panel = await cargarPedidosPanel(locals, new URL('https://example.invalid/panel/pedidos?estado=nuevo'));
		expect(panel.pedidos).toEqual([]);
		expect(panel.resumenEstados.resuelto).toBe(1);
		const otraZona = { ...locals, accesos: locals.accesos.map(a => ({ ...a, zonaK: 'otra' })) };
		expect(await cargarHistorialPedido(otraZona, 'p')).toBeNull();
	} finally {
		sqlite.close();
	}
});
