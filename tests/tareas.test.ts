import { Database } from 'bun:sqlite';
import { expect, test } from 'bun:test';
import { drizzle } from 'drizzle-orm/bun-sqlite';
import { eq, sql } from 'drizzle-orm';
import { readdirSync, readFileSync } from 'node:fs';
import { actualizarPedidoPanel, cargarPedidosPanel } from '../src/lib/features/pedidos/pedidos.server';
import { cargarInicio } from '../src/lib/features/panel/panel.server';
import { resolverAccesos } from '../src/lib/features/permisos/permisos.server';
import { cargarTareasPedido, operarTarea } from '../src/lib/features/tareas/tareas.server';
import { cargarMisTareas, responderTarea } from '../src/lib/features/tareas/tareas-voluntario.server';
import { paraguayAUtc, utcAParaguay } from '../src/lib/features/tareas/tareas';
import { voluntarios } from '../src/lib/server/db/schema';

const form = (datos: Record<string, string | string[]>) => {
	const f = new FormData();
	for (const [k, v] of Object.entries(datos)) for (const x of [v].flat()) f.append(k, x);
	return f;
};

function base() {
	const sqlite = new Database(':memory:');
	for (const file of readdirSync('drizzle').filter((f) => f.endsWith('.sql')).sort()) sqlite.exec(readFileSync('drizzle/' + file, 'utf8'));
	sqlite.exec(`
		INSERT INTO zonas (k,nombre,grupo,lat,lng) VALUES ('a','Ciudad A','Central',-25,-57),('b','Ciudad B','Central',-25,-57);
		INSERT INTO usuarios (id,nombre,email) VALUES ('ana','Ana','a@example.invalid'),('leo','Leo','b@example.invalid'),('lec','Lectura','c@example.invalid');
		INSERT INTO asignaciones (id,usuario_id,rol,zona_k,categoria) VALUES
			('1','ana','coordinador_zona','a','limpieza'),('2','leo','coordinador_zona','b','limpieza'),('3','lec','lectura','a','limpieza');
		INSERT INTO grupos_whatsapp (id,nombre,link,zona_k,categoria) VALUES ('g','Minga A','','a','limpieza'),('h','Minga B','','b','limpieza');
		INSERT INTO voluntarios (id,nombre,telefono,zona_k,categoria,categorias,consentimiento,grupo_id,estado,disponibilidad) VALUES
			('v1','Uno','000000001','a','limpieza','["limpieza"]',1,'g','activo','Hoy'),
			('v2','Dos','000000002','a','limpieza','["limpieza"]',1,'g','activo','No disponible'),
			('v3','Tres','000000003','a','limpieza','["limpieza"]',1,'g','activo','Fines de semana'),
			('v4','Pendiente','000000004','a','limpieza','["limpieza"]',1,'g','pendiente','Hoy'),
			('v5','Otra zona','000000005','b','limpieza','["limpieza"]',1,'h','activo','Hoy');
		INSERT INTO pedidos_familia (id,zona_k,categoria,nombre_contacto,telefono_contacto,descripcion,consentimiento,direccion) VALUES
			('p','a','limpieza','Familia ficticia','000000009','Pedido de prueba',1,'Calle ficticia 123');
	`);
	const db = Object.assign(drizzle(sqlite), {
		batch: (queries: { run: () => unknown; all?: () => unknown }[]) =>
			sqlite.transaction(() => queries.map((q) => ('all' in q && typeof q.all === 'function' ? q.all() : q.run())))()
	}) as unknown as App.Locals['db'];
	const coord = async (id: string) => ({ db, usuario: { id, nombre: id }, accesos: await resolverAccesos(db, id), ip: null }) as unknown as App.Locals;
	const vol = (id: string) => ({ locals: { db, usuario: null, accesos: [], ip: null } as unknown as App.Locals, condicion: eq(voluntarios.id, id) });
	return { sqlite, db, coord, vol };
}

test('hora de Paraguay ida y vuelta', () => {
	const utc = paraguayAUtc('2026-12-20T18:00');
	expect(utc).toBe('2026-12-20T21:00:00.000Z');
	expect(utcAParaguay(utc)).toBe('2026-12-20T18:00');
	expect(paraguayAUtc('2026-02-31T10:00')).toBeNull();
});

test('recorrido completo de tareas en un pedido', async () => {
	const { sqlite, coord, vol } = base();
	try {
		const ana = await coord('ana');
		const leo = await coord('leo');
		const lectura = await coord('lec');
		const id1 = crypto.randomUUID();
		const crear = (extra: Record<string, string | string[]> = {}, id = id1) =>
			operarTarea(ana, 'p', form({ operacion: 'crear', id, titulo: 'Llevar kits de limpieza', prioridad: 'alta', grupoId: 'g', ...extra }));

		// Validaciones y guardado sin asignar.
		expect(await operarTarea(ana, 'p', form({ operacion: 'crear', titulo: 'x' }))).toMatchObject({ ok: false, status: 400 });
		expect(await crear({ limite: '2020-01-01T10:00' })).toMatchObject({ ok: false, status: 400 });
		expect(await crear({ personas: ['v4'] })).toMatchObject({ ok: false, status: 400 }); // no confirmado
		expect(await crear({ personas: ['v5'] })).toMatchObject({ ok: false, status: 400 }); // otro equipo y zona
		expect(await crear({ personas: ['v1', 'v2', 'v1'] })).toEqual({ ok: true, id: id1 });
		// Doble envío del mismo formulario: no duplica.
		expect(await crear({ personas: ['v1', 'v2'] })).toEqual({ ok: true, id: id1, repetido: true });
		const id2 = crypto.randomUUID();
		expect(await operarTarea(ana, 'p', form({ operacion: 'crear', id: id2, titulo: 'Confirmar entrega' }))).toEqual({ ok: true, id: id2 });

		// Otra zona no ve ni modifica.
		await expect(cargarTareasPedido(leo, 'p')).rejects.toMatchObject({ status: 403 });
		await expect(operarTarea(leo, 'p', form({ operacion: 'crear', titulo: 'Intruso' }))).rejects.toMatchObject({ status: 403 });
		// Solo lectura ve las tareas (y nombres, porque tiene voluntarios.ver) pero no puede cambiarlas.
		const vista = await cargarTareasPedido(lectura, 'p');
		expect(vista.gestionar).toBe(false);
		expect(vista.equipos).toEqual([]);
		expect(vista.tareas[0]!.personas.map((p) => p.nombre)).toEqual(['Uno', 'Dos']);
		expect(JSON.stringify(vista)).not.toContain('000000001');
		await expect(operarTarea(lectura, 'p', form({ operacion: 'asignar', tareaId: id1, personas: 'v3' }))).rejects.toMatchObject({ status: 403 });

		let datos = await cargarTareasPedido(ana, 'p');
		expect(datos.resumen).toMatchObject({ pendientes: 2, abiertas: 2, colaboradores: 0 });
		expect(datos.tareas.find((t) => t.id === id2)!.atencion).toBe('Falta asignar personas');
		expect(datos.equipos[0]!.miembros.map((m) => [m.nombre, m.disponible, m.tareasAbiertas])).toEqual([['Dos', false, 1], ['Tres', true, 0], ['Uno', true, 1]]);

		// Voluntarios: cada uno ve lo suyo; uno rechaza.
		const uno = vol('v1');
		const dos = vol('v2');
		const tres = vol('v3');
		const misUno = await cargarMisTareas(uno.locals, uno.condicion);
		expect(misUno).toHaveLength(1);
		expect(JSON.stringify(misUno)).not.toContain('000000009');
		expect(JSON.stringify(misUno)).not.toContain('Calle ficticia');
		const a1 = misUno![0]!.id;
		const a2 = (await cargarMisTareas(dos.locals, dos.condicion))![0]!.id;
		expect(await cargarMisTareas(tres.locals, tres.condicion)).toEqual([]);
		// Otro voluntario no puede responder una asignación ajena.
		expect(await responderTarea(tres.locals, tres.condicion, form({ accion: 'aceptar', id: a1 }))).toMatchObject({ status: 404 });
		expect(await responderTarea(uno.locals, uno.condicion, form({ accion: 'aceptar', id: a1 }))).toEqual({ status: 200 });
		expect(await responderTarea(uno.locals, uno.condicion, form({ accion: 'aceptar', id: a1 }))).toEqual({ status: 200 }); // doble toque
		expect(await responderTarea(dos.locals, dos.condicion, form({ accion: 'rechazar', id: a2, motivo: 'Estoy lejos' }))).toEqual({ status: 200 });
		datos = await cargarTareasPedido(ana, 'p');
		let t1 = datos.tareas.find((t) => t.id === id1)!;
		expect(t1.fase).toBe('en_curso');
		expect(t1.rechazos).toEqual([{ nombre: 'Dos', motivo: 'Estoy lejos' }]);
		expect(t1.atencion).toContain('no puede');

		// Reasignar: se suma Tres y la alerta desaparece. No se duplica a Uno.
		expect(await operarTarea(ana, 'p', form({ operacion: 'asignar', tareaId: id1, personas: ['v3', 'v1'] }))).toMatchObject({ ok: true, agregadas: 1 });
		datos = await cargarTareasPedido(ana, 'p');
		t1 = datos.tareas.find((t) => t.id === id1)!;
		expect(t1.atencion).toBeNull();
		expect(t1.personas.map((p) => p.nombre)).toEqual(['Uno', 'Tres']);
		expect(t1.anteriores).toEqual([{ nombre: 'Dos', estado: 'rechazada', motivo: 'Estoy lejos' }]);

		// Terminar con resultado; una participación terminada no cierra la otra.
		const a3 = (await cargarMisTareas(tres.locals, tres.condicion))![0]!.id;
		expect(await responderTarea(uno.locals, uno.condicion, form({ accion: 'terminar', id: a1 }))).toMatchObject({ status: 400 });
		expect(await responderTarea(uno.locals, uno.condicion, form({ accion: 'terminar', id: a1, resultado: 'Entregamos 3 kits' }))).toEqual({ status: 200 });
		datos = await cargarTareasPedido(ana, 'p');
		t1 = datos.tareas.find((t) => t.id === id1)!;
		expect(t1.personas.map((p) => p.estado)).toEqual(['terminada', 'asignada']);
		expect(t1.fase).toBe('en_curso');
		// Cerrar con alguien sin terminar exige motivo.
		expect(await operarTarea(ana, 'p', form({ operacion: 'cerrar', tareaId: id1, version: String(t1.version) }))).toMatchObject({ ok: false, status: 400 });
		expect(await responderTarea(tres.locals, tres.condicion, form({ accion: 'iniciar', id: a3 }))).toEqual({ status: 200 });
		expect(await responderTarea(tres.locals, tres.condicion, form({ accion: 'terminar', id: a3, resultado: 'Limpiamos el patio' }))).toEqual({ status: 200 });
		datos = await cargarTareasPedido(ana, 'p');
		t1 = datos.tareas.find((t) => t.id === id1)!;
		expect(t1.fase).toBe('para_verificar');
		expect(datos.resumen.colaboradores).toBe(2);

		// Devolver con motivo, volver a terminar y cerrar. Versión vieja = conflicto.
		const pTres = t1.personas.find((p) => p.nombre === 'Tres')!;
		expect(await operarTarea(ana, 'p', form({ operacion: 'devolver', asignacionId: pTres.id, motivo: 'Falta la foto del patio' }))).toMatchObject({ ok: true });
		expect(await responderTarea(tres.locals, tres.condicion, form({ accion: 'terminar', id: a3, resultado: 'Listo, con foto' }))).toEqual({ status: 200 });
		expect(await operarTarea(ana, 'p', form({ operacion: 'editar', tareaId: id1, version: String(t1.version), titulo: 'Llevar kits y limpiar', prioridad: 'alta', grupoId: 'g' }))).toMatchObject({ ok: true });
		expect(await operarTarea(ana, 'p', form({ operacion: 'cerrar', tareaId: id1, version: String(t1.version) }))).toMatchObject({ ok: false, status: 409 });
		expect(await operarTarea(ana, 'p', form({ operacion: 'cerrar', tareaId: id1, version: String(t1.version + 1) }))).toMatchObject({ ok: true });
		expect(await cargarMisTareas(uno.locals, uno.condicion)).toEqual([]);
		expect(await responderTarea(uno.locals, uno.condicion, form({ accion: 'iniciar', id: a1 }))).toMatchObject({ status: 409 });

		// Baja y salida del equipo: se conserva el historial y se señala.
		const id3 = crypto.randomUUID();
		await operarTarea(ana, 'p', form({ operacion: 'crear', id: id3, titulo: 'Repartir agua', grupoId: 'g', personas: ['v1', 'v2'] }));
		sqlite.exec("UPDATE voluntarios SET estado='baja' WHERE id='v2'; UPDATE voluntarios SET grupo_id=NULL WHERE id='v1'");
		datos = await cargarTareasPedido(ana, 'p');
		const t3 = datos.tareas.find((t) => t.id === id3)!;
		expect(t3.personas.map((p) => p.alerta)).toEqual(['Ya no está en el equipo', 'Se dio de baja']);
		expect(t3.atencion).toBe('Revisá a quién reemplazar');
		expect(await cargarMisTareas(dos.locals, sql`0`)).toBeNull();
		const reemplazo = await operarTarea(ana, 'p', form({ operacion: 'reemplazar', asignacionId: t3.personas[1]!.id, voluntarioId: 'v3', motivo: 'Se dio de baja' }));
		expect(reemplazo).toMatchObject({ ok: true });
		expect(await operarTarea(ana, 'p', form({ operacion: 'reemplazar', asignacionId: t3.personas[1]!.id, voluntarioId: 'v3', motivo: 'Otra vez' }))).toMatchObject({ ok: false, status: 409 });

		// Vencida: aparece en Inicio y filtra la bandeja.
		sqlite.exec(`UPDATE tareas SET limite='2020-01-01T00:00:00.000Z' WHERE id='${id2}'`);
		const inicio = await cargarInicio(ana);
		expect(inicio.resumen).toMatchObject({ tareasVencidas: 1, tareasSinAsignar: 1 });
		expect((await cargarInicio(leo)).resumen).toMatchObject({ tareasVencidas: 0, tareasSinAsignar: 0 });
		const bandeja = await cargarPedidosPanel(ana, new URL('https://example.invalid/panel/pedidos?estado=todos&tareas=vencidas'));
		expect(bandeja.pedidos.map((p) => [p.id, p.tareas])).toEqual([['p', { abiertas: 2, vencidas: 1, sinAsignar: 1 }]]);

		// El pedido no se cierra solo y cerrar con tareas abiertas es una excepción explícita.
		const cerrarPedido = (extra: Record<string, string> = {}) =>
			actualizarPedidoPanel(ana, form({ id: 'p', estado: 'resuelto', responsable: 'Minga A', motivo: 'Familia asistida', ...extra }));
		expect(await cerrarPedido()).toMatchObject({ status: 409, data: { tareasAbiertas: 2 } });
		expect(await cerrarPedido({ cerrarConTareas: 'on' })).toMatchObject({ ok: true });
		const [auditado] = sqlite.query("SELECT datos FROM auditoria WHERE accion='pedido.estado' ORDER BY id DESC LIMIT 1").all() as { datos: string }[];
		expect(JSON.parse(auditado!.datos)).toMatchObject({ excepcionTareasAbiertas: 2 });
		const historial = (await cargarTareasPedido(ana, 'p')).tareas.find((t) => t.id === id1)!.historial.map((h) => h.texto);
		expect(historial).toContain('Dos no puede: Estoy lejos');
		expect(historial[0]).toBe('Ana verificó y cerró la tarea');
	} finally {
		sqlite.close();
	}
});
