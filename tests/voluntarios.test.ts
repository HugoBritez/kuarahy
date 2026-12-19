import { expect, test } from 'bun:test';
import { Database } from 'bun:sqlite';
import { drizzle } from 'drizzle-orm/bun-sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { leerTransporte } from '../src/lib/features/voluntarios/transporte';
import { cargarVoluntariosPanel, inscribirVoluntarioPublico } from '../src/lib/features/voluntarios/voluntarios.server';

const centro = { lat: -25.34, lng: -57.60 };
function datos() {
	const f = new FormData();
	for (const [k, v] of Object.entries({
		nombre: 'Ejemplo', telefono: '0000000000', zonaK: 'prueba', categorias: 'logistica',
		consentimiento: 'on', tieneVehiculo: 'on', conductor: 'Conductor de prueba',
		licencia: 'TEST-123', vencimientoLicencia: '2099-12-31', licenciaDeclarada: 'on',
		chapa: 'abc 123', radioKm: '12,5', origenRadio: 'zona', radioLat: '-25.2', radioLng: '-57.5'
	})) f.set(k, v);
	return f;
}

test('usa el centro real de la zona o el punto indicado, nunca un origen incompleto', () => {
	const f = datos();
	expect(leerTransporte(f, centro).datos).toMatchObject({ radioKm: 12.5, radioLat: centro.lat, radioLng: centro.lng, chapa: 'ABC123' });
	expect(leerTransporte(f, { lat: null, lng: null }).error).toBeTruthy();
	f.set('origenRadio', 'punto');
	expect(leerTransporte(f, centro).datos).toMatchObject({ radioLat: -25.2, radioLng: -57.5 });
	f.delete('radioLat');
	expect(leerTransporte(f, centro).error).toBeTruthy();
});

test('rechaza datos de vehículo incompletos, fechas inválidas o vencidas y radios inválidos', () => {
	for (const key of ['conductor','licencia','vencimientoLicencia','licenciaDeclarada','chapa','radioKm','origenRadio']) {
		const f = datos();
		f.delete(key);
		expect(leerTransporte(f, centro).error).toBeTruthy();
	}
	for (const valor of ['2001-01-01','2099-02-30']) {
		const f = datos();
		f.set('vencimientoLicencia', valor);
		expect(leerTransporte(f, centro).error).toBeTruthy();
	}
	for (const valor of ['0','-5','Infinity','NaN']) {
		const f = datos();
		f.set('radioKm', valor);
		expect(leerTransporte(f, centro).error).toBeTruthy();
	}
});

test('guarda transporte solo si se ofrece vehículo y protege los datos por alcance', async () => {
	const sqlite = new Database(':memory:');
	try {
		for (const file of readdirSync('drizzle').filter(f => f.endsWith('.sql')).sort()) {
			sqlite.exec(readFileSync('drizzle/' + file, 'utf8'));
		}
		sqlite.exec("INSERT INTO zonas (k,nombre,grupo,lat,lng) VALUES ('prueba','Prueba','Central',-25.34,-57.6)");
		const db = Object.assign(drizzle(sqlite), {
			batch: (queries: { run: () => unknown }[]) => sqlite.transaction(() => queries.map(q => q.run()))()
		});
		const locals = { db, usuario: null, ip: null, accesos: [] } as unknown as App.Locals;
		const f = datos();
		expect(await inscribirVoluntarioPublico(locals, f)).toMatchObject({ ok: true });
		f.delete('tieneVehiculo');
		expect(await inscribirVoluntarioPublico(locals, f)).toMatchObject({ ok: true });
		expect(sqlite.query('SELECT chapa, licencia, radio_lat FROM voluntarios WHERE tiene_vehiculo=0').get()).toEqual({ chapa:null, licencia:null, radio_lat:null });
		sqlite.exec('PRAGMA foreign_keys=OFF');
		sqlite.exec("INSERT INTO grupos_whatsapp (id,nombre,link,zona_k,categoria) VALUES ('prueba','Equipo','https://chat.whatsapp.com/demo','prueba','logistica'); UPDATE voluntarios SET grupo_id='prueba'");
		const cargar = (zonaK: string, grupos = false) => cargarVoluntariosPanel({
			...locals, usuario: { id: 'prueba', nombre: 'Prueba', email: 'prueba@example.invalid', imagen: null },
			accesos: [
				{ rol: 'lectura', permisos: ['voluntarios.ver'], zonaK: null, categoria: null },
				{ rol: 'coordinador_zona', permisos: grupos ? ['voluntarios.ver_contactos','grupos.editar'] : ['voluntarios.ver_contactos'], zonaK, categoria: 'logistica' }
			]
		}, new URL('http://localhost/panel/voluntarios?vehiculo=1'));
		expect((await cargar('otra', true)).voluntarios[0].invitacion).toBeNull();
		expect((await cargar('prueba')).voluntarios[0].invitacion).toBeNull();
		expect((await cargar('prueba', true)).voluntarios[0].invitacion).toBe('https://chat.whatsapp.com/demo');
		sqlite.exec("UPDATE grupos_whatsapp SET oculto=1");
		expect((await cargar('prueba', true)).voluntarios[0].invitacion).toBeNull();
		expect((await cargar('otra')).voluntarios[0].transporte).toBeNull();
		expect((await cargar('prueba')).voluntarios[0].transporte).toMatchObject({ licencia: 'TEST-123', chapa: 'ABC123', radioKm: 12.5 });
		expect(JSON.stringify(sqlite.query('SELECT datos FROM auditoria').all())).not.toContain('TEST-123');
	} finally { sqlite.close(); }
});

test('perfil privado, disponibilidad y cierre de sesión', async () => {
	const { GET, POST } = await import('../src/routes/api/voluntariado/+server');
	const sqlite = new Database(':memory:');
	try {
		for (const file of readdirSync('drizzle').filter(f => f.endsWith('.sql')).sort()) {
			sqlite.exec(readFileSync('drizzle/' + file, 'utf8'));
		}
		sqlite.exec("INSERT INTO zonas (k,nombre,grupo,lat,lng) VALUES ('prueba','Prueba','Central',-25.34,-57.6)");
		const db = Object.assign(drizzle(sqlite), {
			batch: (queries: { run: () => unknown }[]) => sqlite.transaction(() => queries.map(q => q.run()))()
		});
		const locals = { db, usuario: null, ip: null, accesos: [] } as unknown as App.Locals;
		const url = new URL('https://example.invalid/api/voluntariado');
		const jar = new Map<string, string>();
		const cookies = { get: jar.get.bind(jar), set: jar.set.bind(jar), delete: jar.delete.bind(jar) } as unknown as import('@sveltejs/kit').Cookies;
		const get = () => GET({ locals, cookies, url } as Parameters<typeof GET>[0]);
		const post = (accion: string, extra = {}) => POST({
			locals, cookies, url, request: new Request(url, { method: 'POST', headers: { Origin: url.origin }, body: new URLSearchParams({ accion, ...extra }) })
		} as Parameters<typeof POST>[0]);
		expect(await (await get()).json()).toBeNull();
		sqlite.exec("INSERT INTO grupos_whatsapp (id,nombre,link) VALUES ('g','Equipo de prueba','https://example.invalid/grupo')");
		const alta = new FormData();
		for (const campo of ['nombre','telefono','zonaK','categorias','consentimiento']) alta.set(campo, String(datos().get(campo)));
		alta.set('grupoId','inexistente');
		expect(await inscribirVoluntarioPublico(locals, alta, { cookies, url })).toMatchObject({ status: 400 });
		alta.set('grupoId','g');
		sqlite.exec("UPDATE grupos_whatsapp SET zona_k='prueba', categoria='salud'");
		expect(await inscribirVoluntarioPublico(locals, alta, { cookies, url })).toMatchObject({ status: 400 });
		sqlite.exec("UPDATE grupos_whatsapp SET categoria='logistica', oculto=1");
		expect(await inscribirVoluntarioPublico(locals, alta, { cookies, url })).toMatchObject({ status: 400 });
		sqlite.exec("UPDATE grupos_whatsapp SET oculto=0");
		expect(await inscribirVoluntarioPublico(locals, alta, { cookies, url })).toMatchObject({ ok: true });
		expect(sqlite.query('SELECT grupo_id, disponibilidad, tiene_vehiculo, licencia FROM voluntarios').get())
			.toEqual({ grupo_id: 'g', disponibilidad: null, tiene_vehiculo: 0, licencia: null });
		expect((await post('equipo', { grupoId: 'g' })).status).toBe(409);
		sqlite.exec("UPDATE voluntarios SET grupo_id=NULL");
		expect((await post('equipo', { grupoId: 'g' })).status).toBe(200);
		expect((await post('vehiculo', { zonaK: 'prueba' })).status).toBe(400);
		expect((await post('vehiculo', Object.fromEntries(datos()))).status).toBe(200);
		expect(sqlite.query('SELECT tiene_vehiculo, radio_km FROM voluntarios').get()).toEqual({ tiene_vehiculo: 1, radio_km: 12.5 });
		const perfil = await get();
		expect(perfil.headers.get('cache-control')).toContain('no-store');
		expect(await perfil.json()).toEqual({ nombre:'Ejemplo', zona:'Prueba', categorias:['logistica'], disponibilidad:null });
		expect((await post('disponibilidad', { disponibilidad: 'No disponible' })).status).toBe(200);
		expect((await (await get()).json()).disponibilidad).toBe('No disponible');
		sqlite.exec("UPDATE voluntarios SET grupo_id=NULL; UPDATE grupos_whatsapp SET categoria='limpieza'");
		expect((await post('equipo', { grupoId: 'g' })).status).toBe(409);
		expect((await post('equipo', { grupoId: 'g', nuevaArea: 'limpieza' })).status).toBe(200);
		expect((await (await get()).json()).categorias).toEqual(['limpieza','logistica']);
		sqlite.exec("INSERT INTO grupos_whatsapp (id,nombre,link,zona_k,categoria) VALUES ('otro','Otra minga','','prueba','limpieza'); UPDATE voluntarios SET estado='activo'");
		expect((await post('equipo', { grupoId:'otro', anterior:'equivocado' })).status).toBe(409);
		expect((await post('equipo', { grupoId:'otro', anterior:'g' })).status).toBe(200);
		expect(sqlite.query('SELECT grupo_id, estado FROM voluntarios').get()).toEqual({ grupo_id:'otro', estado:'pendiente' });
		expect((await post('dejarEquipo', { anterior:'g' })).status).toBe(409);
		expect((await post('dejarEquipo', { anterior:'otro' })).status).toBe(200);
		expect(sqlite.query('SELECT grupo_id, estado FROM voluntarios').get()).toEqual({ grupo_id:null, estado:'pendiente' });
		expect((await (await get()).json()).nombre).toBe('Ejemplo');
		expect((await post('entrar')).status).toBe(400);
		await post('salir');
		expect(await (await get()).json()).toBeNull();
		expect((await post('disponibilidad', { disponibilidad: 'Hoy' })).status).toBe(401);
	} finally { sqlite.close(); }
});

test('Google vincula solo el perfil local, permite volver sin cookie y no concede roles', async () => {
	const { GET, POST } = await import('../src/routes/api/voluntariado/+server');
	const { resolverAccesos, exigirSesion } = await import('../src/lib/features/permisos/permisos.server');
	const sqlite = new Database(':memory:');
	try {
		for (const file of readdirSync('drizzle').filter(f => f.endsWith('.sql')).sort()) {
			sqlite.exec(readFileSync('drizzle/' + file, 'utf8'));
		}
		sqlite.exec("INSERT INTO zonas (k,nombre,grupo,lat,lng) VALUES ('prueba','Prueba','Central',-25.34,-57.6)");
		sqlite.exec("INSERT INTO usuarios (id,nombre,email) VALUES ('a','A','a@example.invalid'),('b','B','b@example.invalid')");
		const db = Object.assign(drizzle(sqlite), {
			batch: (queries: { run: () => unknown }[]) => sqlite.transaction(() => queries.map(q => q.run()))()
		});
		const locals = { db, usuario: null, ip: null, accesos: [] } as unknown as App.Locals;
		const url = new URL('https://example.invalid/api/voluntariado?estado');
		const jar = new Map<string, string>();
		const cookies = { get: jar.get.bind(jar), set: jar.set.bind(jar), delete: jar.delete.bind(jar) } as unknown as import('@sveltejs/kit').Cookies;
		const estado = async () => (await GET({ locals, cookies, url } as Parameters<typeof GET>[0])).json();
		const vincular = () => POST({ locals, cookies, url, request: new Request(url, {
			method: 'POST', headers: { Origin: url.origin }, body: new URLSearchParams({ accion: 'vincular' })
		}) } as Parameters<typeof POST>[0]);
		await inscribirVoluntarioPublico(locals, datos(), { cookies, url });
		expect((await vincular()).status).toBe(401);
		locals.usuario = { id: 'a', nombre: 'A', email: 'a@example.invalid', imagen: null };
		expect(await resolverAccesos(locals.db, 'a')).toEqual([]);
		expect(() => exigirSesion(locals)).toThrow();
		expect((await estado()).vinculada).toBe(false);
		expect((await vincular()).status).toBe(200);
		expect(jar.size).toBe(0);
		expect(await estado()).toMatchObject({ vinculada: true, perfil: { nombre: 'Ejemplo' } });
		expect(await inscribirVoluntarioPublico(locals, datos(), { cookies, url })).toMatchObject({ status: 409 });
		locals.usuario = { ...locals.usuario, id: 'b', email: 'b@example.invalid' };
		expect((await estado()).perfil).toBeNull();
		expect((await vincular()).status).toBe(409);
		expect(await inscribirVoluntarioPublico(locals, datos(), { cookies, url })).toMatchObject({ ok: true });
		expect((await estado()).vinculada).toBe(true);
		expect(jar.size).toBe(0);
		sqlite.exec("UPDATE voluntarios SET estado='baja' WHERE usuario_id='b'");
		expect(await estado()).toMatchObject({ baja: true, perfil: null });
		locals.usuario = null;
		expect((await estado()).perfil).toBeNull();
	} finally { sqlite.close(); }
});
