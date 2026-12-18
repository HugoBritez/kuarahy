/*
 * Carga datos iniciales en D1 desde una carpeta FUERA del repositorio.
 *
 *   bun run db:cargar -- <carpeta> [--remote] [--forzar]
 *
 * La carpeta debe tener: datos-publicos.json, barrios-asuncion.json y
 * refugios-municipalidad.json. Sin --remote carga la base local (desarrollo).
 *
 * Los datos reales NUNCA se suben a git. Este script solo los lee del disco y
 * los manda a la base.
 *
 * Es un script de carga INICIAL: pisa lugares, novedades, organizaciones,
 * refugios, grupos y formularios con el contenido de los archivos. Por eso, con
 * --remote se niega a correr si la base ya tiene lugares, salvo que se pase
 * --forzar (puede borrar novedades cargadas después desde la página).
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const args = process.argv.slice(2);
const remoto = args.includes('--remote');
const forzar = args.includes('--forzar');
const carpeta = args.find((a) => !a.startsWith('--'));
const BASE = 'kuarahy';

if (!carpeta) {
	console.error('Uso: bun run db:cargar -- <carpeta-con-los-json> [--remote] [--forzar]');
	process.exit(1);
}

const dir = resolve(carpeta);
if (dir.startsWith(resolve('.') + '/') && !dir.includes('node_modules')) {
	console.error(
		'La carpeta de datos está dentro del repositorio. Ponla afuera para no subir datos reales por accidente.'
	);
	process.exit(1);
}

function leer<T>(nombre: string): T {
	const ruta = join(dir, nombre);
	if (!existsSync(ruta)) {
		console.error(`Falta ${nombre} en ${dir}`);
		process.exit(1);
	}
	return JSON.parse(readFileSync(ruta, 'utf8')) as T;
}

/* ---------- Tipos de los archivos ---------- */
type Zona = { k: string; n: string; g: string; c?: [number, number]; z?: number };
type Barrio = { n: string; z: string; c?: [number, number]; a?: unknown };
type Novedad = { tipo: string; texto: string; fecha: string };
type Lugar = {
	nombre: string;
	tipo: string;
	estado: string;
	zona: string | null;
	barrio: string | null;
	direccion: string | null;
	mapa: string | null;
	que_necesitan: string | null;
	horario: string | null;
	contacto: string | null;
	quienes: string | null;
	fuente: string | null;
	verificado: boolean;
	creado: string;
	actualizado: string;
	novedades: Novedad[];
};
type Org = {
	nombre: string;
	tipo: string;
	zona: string | null;
	barrio: string | null;
	que_hacen: string | null;
	contacto: string | null;
	redes: string | null;
	verificado: boolean;
	creado: string;
};
type Enlace = { nombre: string; descripcion: string | null; link: string; fuente: string | null };
type Datos = {
	situacion_oficial: { familias: number; refugios: number; fecha: string; fuente: string };
	zonas: Zona[];
	tipos_de_tarea: Record<string, string>;
	tipos_de_organizacion: Record<string, string>;
	estados_de_novedad: Record<string, string>;
	lugares: Lugar[];
	organizaciones: Org[];
	grupos_whatsapp: Enlace[];
	formularios: Enlace[];
};
type Refugio = {
	n: string;
	g: string;
	zona: string | null;
	prop: string | null;
	fam: number | null;
	tel: string | null;
	mapa: string | null;
	c: [number, number] | null;
};

const datos = leer<Datos>('datos-publicos.json');
const barrios = leer<{ barrios: Barrio[] }>('barrios-asuncion.json').barrios;
const refugios = leer<{ refugios: Refugio[] }>('refugios-municipalidad.json').refugios;

/* ---------- Utilidades ---------- */
const q = (v: unknown): string => {
	if (v === null || v === undefined || v === '') return 'NULL';
	if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'NULL';
	if (typeof v === 'boolean') return v ? '1' : '0';
	return `'${String(v).replace(/'/g, "''")}'`;
};

/** Texto obligatorio: vacío se guarda como cadena vacía, no como NULL. */
const qt = (v: string | null | undefined) => `'${String(v ?? '').replace(/'/g, "''")}'`;

const slug = (s: string) =>
	s
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, 80);

/** Saca [lat, lng] de un link de Google Maps si lo trae (q=lat,lng · @lat,lng · query=lat,lng). */
function coordsDe(url: string | null): [number, number] | null {
	if (!url) return null;
	const m = decodeURIComponent(url).match(/(?:[?&](?:q|query|ll)=|@)(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/);
	if (!m) return null;
	const lat = Number(m[1]);
	const lng = Number(m[2]);
	return lat > -28 && lat < -22 && lng > -63 && lng < -54 ? [lat, lng] : null;
}

const idUnico = (nombres: string[], tabla: string) => {
	const vistos = new Set<string>();
	return nombres.map((n) => {
		const id = slug(n);
		if (!id || vistos.has(id)) {
			console.error(`Id repetido o vacío en ${tabla}: "${n}"`);
			process.exit(1);
		}
		vistos.add(id);
		return id;
	});
};

/* ---------- Validación de referencias (antes de tocar la base) ---------- */
const zonasOk = new Set(datos.zonas.map((z) => z.k));
const tareasOk = new Set(Object.keys(datos.tipos_de_tarea));
const tiposOrgOk = new Set(Object.keys(datos.tipos_de_organizacion));
const estadosOk = new Set(Object.keys(datos.estados_de_novedad));
const barriosOk = new Set(barrios.map((b) => b.n));
const errores: string[] = [];
const exige = (ok: boolean, msg: string) => ok || errores.push(msg);

for (const b of barrios) exige(zonasOk.has(b.z), `Barrio "${b.n}": zona desconocida ${b.z}`);
for (const l of datos.lugares) {
	exige(tareasOk.has(l.tipo), `Lugar "${l.nombre}": tipo desconocido ${l.tipo}`);
	exige(!l.zona || zonasOk.has(l.zona), `Lugar "${l.nombre}": zona desconocida ${l.zona}`);
	exige(l.estado === 'activo' || l.estado === 'cerrado', `Lugar "${l.nombre}": estado ${l.estado}`);
	for (const n of l.novedades) exige(estadosOk.has(n.tipo), `Novedad de "${l.nombre}": tipo ${n.tipo}`);
}
for (const o of datos.organizaciones) {
	exige(tiposOrgOk.has(o.tipo), `Organización "${o.nombre}": tipo desconocido ${o.tipo}`);
	exige(!o.zona || zonasOk.has(o.zona), `Organización "${o.nombre}": zona desconocida ${o.zona}`);
}
if (errores.length) {
	console.error('Los datos tienen referencias rotas:\n - ' + errores.join('\n - '));
	process.exit(1);
}

/* ---------- Generación del SQL ---------- */
const sql: string[] = [];
const barrioId = (n: string | null) =>
	n && barriosOk.has(n) ? `(SELECT id FROM barrios WHERE nombre = ${q(n)})` : 'NULL';
/** Si el barrio no está en la lista oficial, se guarda el texto tal cual. */
const barrioOtro = (n: string | null) => (n && !barriosOk.has(n) ? q(n) : 'NULL');

for (const z of datos.zonas)
	sql.push(
		`INSERT INTO zonas (k, nombre, grupo, lat, lng, zoom) VALUES (${q(z.k)}, ${q(z.n)}, ${q(z.g)}, ${q(z.c?.[0])}, ${q(z.c?.[1])}, ${q(z.z)}) ON CONFLICT(k) DO UPDATE SET nombre=excluded.nombre, grupo=excluded.grupo, lat=excluded.lat, lng=excluded.lng, zoom=excluded.zoom;`
	);
for (const [tabla, dic] of [
	['tipos_tarea', datos.tipos_de_tarea],
	['tipos_organizacion', datos.tipos_de_organizacion],
	['estados_novedad', datos.estados_de_novedad]
] as const)
	for (const [k, nombre] of Object.entries(dic))
		sql.push(
			`INSERT INTO ${tabla} (k, nombre) VALUES (${q(k)}, ${q(nombre)}) ON CONFLICT(k) DO UPDATE SET nombre=excluded.nombre;`
		);

for (const b of barrios)
	sql.push(
		`INSERT INTO barrios (nombre, zona_k, lat, lng, poligono) VALUES (${q(b.n)}, ${q(b.z)}, ${q(b.c?.[0])}, ${q(b.c?.[1])}, ${q(b.a ? JSON.stringify(b.a) : null)}) ON CONFLICT(nombre) DO UPDATE SET zona_k=excluded.zona_k, lat=excluded.lat, lng=excluded.lng, poligono=excluded.poligono;`
	);

const idsLugar = idUnico(datos.lugares.map((l) => l.nombre), 'lugares');
datos.lugares.forEach((l, i) => {
	const id = idsLugar[i];
	const c = coordsDe(l.mapa);
	sql.push(
		`INSERT INTO lugares (id, nombre, tipo_k, estado, zona_k, barrio_id, barrio_otro, direccion, mapa_url, lat, lng, que_necesitan, horario, contacto, quienes, fuente, verificado, oculto, creado, actualizado) VALUES (${q(id)}, ${q(l.nombre)}, ${q(l.tipo)}, ${q(l.estado)}, ${q(l.zona)}, ${barrioId(l.barrio)}, ${barrioOtro(l.barrio)}, ${q(l.direccion)}, ${q(l.mapa)}, ${q(c?.[0])}, ${q(c?.[1])}, ${q(l.que_necesitan)}, ${q(l.horario)}, ${q(l.contacto)}, ${q(l.quienes)}, ${q(l.fuente)}, ${q(l.verificado)}, 0, ${q(l.creado)}, ${q(l.actualizado)}) ON CONFLICT(id) DO UPDATE SET nombre=excluded.nombre, tipo_k=excluded.tipo_k, estado=excluded.estado, zona_k=excluded.zona_k, barrio_id=excluded.barrio_id, barrio_otro=excluded.barrio_otro, direccion=excluded.direccion, mapa_url=excluded.mapa_url, lat=excluded.lat, lng=excluded.lng, que_necesitan=excluded.que_necesitan, horario=excluded.horario, contacto=excluded.contacto, quienes=excluded.quienes, fuente=excluded.fuente, verificado=excluded.verificado, creado=excluded.creado, actualizado=excluded.actualizado;`
	);
	sql.push(`DELETE FROM novedades WHERE lugar_id = ${q(id)};`);
	for (const n of l.novedades)
		sql.push(
			`INSERT INTO novedades (lugar_id, estado_k, texto, creado) VALUES (${q(id)}, ${q(n.tipo)}, ${qt(n.texto)}, ${q(n.fecha)});`
		);
});

const idsOrg = idUnico(datos.organizaciones.map((o) => o.nombre), 'organizaciones');
datos.organizaciones.forEach((o, i) =>
	sql.push(
		`INSERT INTO organizaciones (id, nombre, tipo_k, zona_k, barrio_id, barrio_otro, que_hacen, contacto, redes, verificado, oculto, creado) VALUES (${q(idsOrg[i])}, ${q(o.nombre)}, ${q(o.tipo)}, ${q(o.zona)}, ${barrioId(o.barrio)}, ${barrioOtro(o.barrio)}, ${q(o.que_hacen)}, ${q(o.contacto)}, ${q(o.redes)}, ${q(o.verificado)}, 0, ${q(o.creado)}) ON CONFLICT(id) DO UPDATE SET nombre=excluded.nombre, tipo_k=excluded.tipo_k, zona_k=excluded.zona_k, barrio_id=excluded.barrio_id, barrio_otro=excluded.barrio_otro, que_hacen=excluded.que_hacen, contacto=excluded.contacto, redes=excluded.redes, verificado=excluded.verificado, creado=excluded.creado;`
	)
);

const idsRef = idUnico(refugios.map((r) => r.n), 'refugios');
refugios.forEach((r, i) =>
	sql.push(
		`INSERT INTO refugios (id, nombre, grupo, sector, propietario, familias, contacto, mapa_url, lat, lng) VALUES (${q(idsRef[i])}, ${q(r.n)}, ${q(r.g)}, ${q(r.zona)}, ${q(r.prop)}, ${q(r.fam)}, ${q(r.tel)}, ${q(r.mapa)}, ${q(r.c?.[0])}, ${q(r.c?.[1])}) ON CONFLICT(id) DO UPDATE SET nombre=excluded.nombre, grupo=excluded.grupo, sector=excluded.sector, propietario=excluded.propietario, familias=excluded.familias, contacto=excluded.contacto, mapa_url=excluded.mapa_url, lat=excluded.lat, lng=excluded.lng;`
	)
);

for (const [tabla, lista] of [
	['grupos_whatsapp', datos.grupos_whatsapp],
	['formularios', datos.formularios]
] as const) {
	const ids = idUnico(lista.map((x) => x.nombre), tabla);
	lista.forEach((x, i) =>
		sql.push(
			`INSERT INTO ${tabla} (id, nombre, descripcion, link, fuente, oculto) VALUES (${q(ids[i])}, ${q(x.nombre)}, ${q(x.descripcion)}, ${q(x.link)}, ${q(x.fuente)}, 0) ON CONFLICT(id) DO UPDATE SET nombre=excluded.nombre, descripcion=excluded.descripcion, link=excluded.link, fuente=excluded.fuente;`
		)
	);
}

const s = datos.situacion_oficial;
sql.push(
	`INSERT INTO situacion_oficial (id, familias, refugios, fecha, fuente) VALUES (1, ${q(s.familias)}, ${q(s.refugios)}, ${q(s.fecha)}, ${q(s.fuente)}) ON CONFLICT(id) DO UPDATE SET familias=excluded.familias, refugios=excluded.refugios, fecha=excluded.fecha, fuente=excluded.fuente;`
);

/* ---------- Ejecución ---------- */
const destino = remoto ? '--remote' : '--local';
const wrangler = (extra: string[]) =>
	spawnSync('bunx', ['wrangler', 'd1', 'execute', BASE, destino, ...extra], { encoding: 'utf8' });

if (remoto && !forzar) {
	const r = wrangler(['--json', '--command', 'SELECT COUNT(*) AS n FROM lugares']);
	const n = Number(/"n":\s*(\d+)/.exec(r.stdout)?.[1] ?? NaN);
	if (!Number.isFinite(n)) {
		console.error('No pude consultar la base remota:\n' + (r.stderr || r.stdout));
		process.exit(1);
	}
	if (n > 0) {
		console.error(
			`La base remota ya tiene ${n} lugares. Cargar de nuevo puede pisar cambios hechos desde la página. Usa --forzar si estás seguro.`
		);
		process.exit(1);
	}
}

const tmp = mkdtempSync(join(tmpdir(), 'kuarahy-carga-'));
const archivo = join(tmp, 'carga.sql');
writeFileSync(archivo, sql.join('\n') + '\n');
try {
	const r = wrangler(['--yes', '--file', archivo]);
	if (r.status !== 0) {
		console.error(r.stderr || r.stdout);
		process.exit(r.status ?? 1);
	}
	console.log(
		`Listo (${remoto ? 'REMOTO' : 'local'}): ${datos.zonas.length} zonas, ${barrios.length} barrios, ${datos.lugares.length} lugares, ${datos.organizaciones.length} organizaciones, ${refugios.length} refugios, ${datos.grupos_whatsapp.length} grupos, ${datos.formularios.length} formularios.`
	);
} finally {
	rmSync(tmp, { recursive: true, force: true });
}
