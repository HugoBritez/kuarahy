import { Database } from 'bun:sqlite';
import { expect, test } from 'bun:test';
import { drizzle } from 'drizzle-orm/bun-sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { cargarLugaresPanel, confirmarIntegrante, guardarGrupo } from '../src/lib/features/emergencia/panel-lugares.server';
import { resolverAccesos } from '../src/lib/features/permisos/permisos.server';

function formulario(datos: Record<string, string>) {
	const form = new FormData();
	for (const [k, v] of Object.entries(datos)) form.set(k, v);
	return form;
}

test('equipos por alcance, responsable, confirmación, disponibilidad y salida', async () => {
	const sqlite = new Database(':memory:');
	try {
		for (const file of readdirSync('drizzle').filter(f => f.endsWith('.sql')).sort()) {
			sqlite.exec(readFileSync('drizzle/' + file, 'utf8'));
		}
		sqlite.exec(`
			INSERT INTO zonas (k,nombre,grupo,lat,lng) VALUES ('a','A','Central',-25,-57),('b','B','Central',-25,-57);
			INSERT INTO usuarios (id,nombre,email) VALUES ('uno','Ana','a@example.invalid'),('dos','Leo','b@example.invalid');
			INSERT INTO asignaciones (id,usuario_id,rol,zona_k,categoria) VALUES
				('1','uno','coordinador_zona','a','limpieza'),('2','dos','coordinador_zona','b','limpieza');
			INSERT INTO grupos_whatsapp (id,nombre,link,zona_k,categoria) VALUES ('g','Minga','','a','limpieza');
			INSERT INTO voluntarios (id,nombre,telefono,zona_k,categoria,categorias,consentimiento,grupo_id,estado,disponibilidad) VALUES
				('v','Prueba','000000000','a','limpieza','["limpieza"]',1,'g','contactado','Hoy'),
				('w','Otra','000000000','a','limpieza','["limpieza"]',1,'g','activo','No disponible'),
				('x','Baja','000000000','a','limpieza','["limpieza"]',1,'g','baja','Hoy'),
				('y','Sin horario','000000000','a','limpieza','["limpieza"]',1,'g','activo',NULL);
		`);
		const db = Object.assign(drizzle(sqlite), {
			batch: (queries: { run: () => unknown }[]) => sqlite.transaction(() => queries.map(q => q.run()))()
		}) as unknown as App.Locals['db'];
		const coord = async (id: string) => ({ db, usuario: { id }, accesos: await resolverAccesos(db, id), ip: null }) as App.Locals;
		const local = await coord('uno');
		const otro = await coord('dos');
		const url = new URL('https://example.invalid/panel/lugares');
		const guardar = (responsableId: string) => guardarGrupo(local, formulario({
			id:'g', nombre:'Minga', zonaK:'a', categoria:'limpieza', visible:'on', responsableId
		}), url.origin);
		expect(await guardar('dos')).toMatchObject({ status: 400 });
		expect(await guardar('uno')).toEqual({ ok: true });
		const grupo = async () => (await cargarLugaresPanel(local, url)).grupos[0];
		expect(await grupo()).toMatchObject({ responsable:'Ana', activos:2, disponibles:0, pendientes:1 });
		expect((await grupo()).miembros).toHaveLength(3);
		expect((await cargarLugaresPanel(otro, url)).grupos).toEqual([]);
		const form = formulario({ id:'v', grupoId:'g' });
		await expect(confirmarIntegrante(otro, form)).rejects.toMatchObject({ status: 403 });
		expect(await confirmarIntegrante(local, form)).toEqual({ ok:true });
		expect(await grupo()).toMatchObject({ activos:3, disponibles:1, pendientes:0 });
		expect(await confirmarIntegrante(local, form)).toMatchObject({ status:409 });
		sqlite.exec("UPDATE voluntarios SET grupo_id=NULL, estado='pendiente' WHERE id='v'");
		expect(await confirmarIntegrante(local, form)).toMatchObject({ status:409 });
		expect(await grupo()).toMatchObject({ activos:2, disponibles:0, pendientes:0 });
		sqlite.exec("UPDATE usuarios SET activo=0 WHERE id='uno'");
		expect(await guardar('uno')).toMatchObject({ status:400 });
	} finally { sqlite.close(); }
});
