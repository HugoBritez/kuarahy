import { Database } from 'bun:sqlite';
import { expect, test } from 'bun:test';
import { drizzle } from 'drizzle-orm/bun-sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { cargar, registrar } from '../src/lib/features/donaciones/inventario.server';
import { cambio } from '../src/lib/features/donaciones/inventario';
import { ROLES, type Rol } from '../src/lib/features/permisos/permisos';

function base() {
	const sqlite = new Database(':memory:');
	for (const file of readdirSync('drizzle')
		.filter((f) => f.endsWith('.sql'))
		.sort())
		sqlite.exec(readFileSync('drizzle/' + file, 'utf8'));
	sqlite.exec(readFileSync('drizzle/0011_donaciones.sql', 'utf8'));
	sqlite.exec(`
		INSERT INTO zonas(k,nombre,grupo) VALUES ('a','A','Central'),('b','B','Central');
		INSERT INTO usuarios(id,nombre,email) VALUES ('u','Prueba','prueba@example.invalid');
		INSERT INTO tipos_tarea VALUES ('acopio','Acopio');
		INSERT INTO lugares(id,nombre,tipo_k,zona_k) VALUES ('x','Centro','acopio','a'),('y','Plaza','acopio','b');
		INSERT INTO pedidos_familia(id,zona_k,categoria,nombre_contacto,telefono_contacto,descripcion,consentimiento)
			VALUES ('p','a','alimentacion','Demo','00000000','Prueba',1);
		INSERT INTO aportes(id,propietario,punto,producto,categoria,unidad,cantidad)
			VALUES ('a','demo','x','Arroz','alimentacion','paquetes',10);
	`);
	const db = Object.assign(drizzle(sqlite), {
		batch: (queries: { run: () => { changes: number } }[]) =>
			sqlite.transaction(() => queries.map((q) => ({ meta: q.run() })))()
	});
	const coord = (
		rol: Rol = 'administrador',
		zonaK: string | null = null,
		categoria: string | null = null
	) =>
		({
			db,
			usuario: { id: 'u' },
			accesos: [{ rol, permisos: ROLES[rol].permisos, zonaK, categoria }],
			ip: null
		}) as unknown as App.Locals;
	const mover = (
		tipo: string,
		cantidad: number,
		version: number,
		extra: Record<string, string> = {},
		locals = coord()
	) => {
		const f = new FormData();
		for (const [k, v] of Object.entries({
			id: crypto.randomUUID(),
			punto: 'x',
			tipo,
			cantidad,
			version,
			...extra
		}))
			f.set(k, String(v));
		return registrar(locals, f);
	};
	return { sqlite, coord, mover };
}

test('Una recepción parcial no infla el disponible. Las reservas son por pedido y los reintentos no duplican entregas.', async () => {
	const { sqlite, coord, mover } = base();
	try {
		const lote = crypto.randomUUID(),
			pedido = 'p';
		await mover('recibir', 6, 0, { aporte: 'a', id: lote });
		expect((await cargar(coord())).pendientes[0].recibido).toBe(6);
		await expect(mover('recibir', 5, 1, { aporte: 'a' })).rejects.toMatchObject({ status: 409 });
		await mover('reservar', 4, 1, { pedido, lote });
		const saldo = async () => {
			const l = (await cargar(coord())).lotes[0];
			return [l.fisico, l.fisico - l.reservado];
		};
		expect(await saldo()).toEqual([6, 2]);
		await expect(mover('entregar', 3, 2, { pedido, lote })).rejects.toMatchObject({ status: 409 });
		await expect(mover('entregar', 1, 1, { pedido, lote })).rejects.toMatchObject({ status: 409 });
		const id = crypto.randomUUID();
		await Promise.all([1, 2].map(() => mover('distribuir', 4, 2, { lote, pedido, id })));
		expect(await saldo()).toEqual([2, 2]);
		expect((await cargar(coord())).historial).toHaveLength(3);
	} finally {
		sqlite.close();
	}
});
test('El alcance aplica al origen, al destino y a la categoría. El traslado conserva el total.', async () => {
	const { sqlite, coord, mover } = base();
	try {
		const lote = crypto.randomUUID();
		await mover('entrada', 5, 0, { id: lote, unidad: 'kg', producto: 'Arroz' });
		expect((await cargar(coord('lectura', 'b'))).lotes).toHaveLength(0);
		expect((await cargar(coord('lectura', 'a', 'ropa'))).pendientes).toHaveLength(0);
		await expect(
			mover('trasladar', 2, 1, { lote, destino: 'y' }, coord('coordinador_zona', 'a'))
		).rejects.toMatchObject({ status: 403 });
		await expect(
			mover('perdida', 2, 1, { lote, motivo: 'Prueba' }, coord('lectura'))
		).rejects.toMatchObject({ status: 403 });
		await mover('trasladar', 2, 1, { lote, destino: 'y' });
		expect((await cargar(coord('lectura', 'b'))).lotes[0].fisico).toBe(2);
		expect((await cargar(coord('lectura', 'a'))).lotes[0].fisico).toBe(3);
	} finally {
		sqlite.close();
	}
});
test('Un lote vencido no se entrega, pero permite liberar y registrar pérdidas', () => {
	const lote = { vence: '2000-01-01', fisico: 6, reservado: 4 };
	expect(cambio('distribuir', 4, lote, 4)).toBeNull();
	expect(cambio('entregar', 2, lote, 0)).toBeNull();
	expect(cambio('liberar', 4, lote, 4)).toEqual([0, -4]);
	expect(cambio('perdida', 2, lote, 0)).toEqual([-2, 0]);
	expect(cambio('perdida', -1, lote, 0)).toBeNull();
});

test('Cerrar un aporte parcial conserva lo recibido y bloquea nuevas recepciones', async () => {
	const { sqlite, coord, mover } = base();
	try {
		await mover('recibir', 6, 0, { aporte: 'a' });
		await mover('cancelar', 0, 1, { aporte: 'a' });
		await expect(mover('recibir', 1, 2, { aporte: 'a' })).rejects.toMatchObject({ status: 409 });
		const panel = await cargar(coord());
		expect(panel.pendientes).toHaveLength(0);
		expect(panel.lotes[0].fisico).toBe(6);
	} finally {
		sqlite.close();
	}
});
