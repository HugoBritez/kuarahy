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
		const cargar = (zonaK: string) => cargarVoluntariosPanel({
			...locals, usuario: { id: 'prueba', nombre: 'Prueba', email: 'prueba@example.invalid', imagen: null },
			accesos: [
				{ rol: 'lectura', permisos: ['voluntarios.ver'], zonaK: null, categoria: null },
				{ rol: 'coordinador_zona', permisos: ['voluntarios.ver_contactos'], zonaK, categoria: 'logistica' }
			]
		}, new URL('http://localhost/panel/voluntarios?vehiculo=1'));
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
		await inscribirVoluntarioPublico(locals, datos(), { cookies, url });
		const perfil = await get();
		expect(perfil.headers.get('cache-control')).toContain('no-store');
		expect(await perfil.json()).toEqual({ nombre:'Ejemplo', zona:'Prueba', categorias:['logistica'], disponibilidad:null });
		expect((await post('disponibilidad', { disponibilidad: 'No disponible' })).status).toBe(200);
		expect((await (await get()).json()).disponibilidad).toBe('No disponible');
		expect((await post('entrar')).status).toBe(400);
		await post('salir');
		expect(await (await get()).json()).toBeNull();
		expect((await post('disponibilidad', { disponibilidad: 'Hoy' })).status).toBe(401);
	} finally { sqlite.close(); }
});
