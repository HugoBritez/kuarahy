import { sql } from 'drizzle-orm';
import { index, integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/*
 * Esquema de Kuarahy (D1 / SQLite).
 *
 * Reglas:
 * - Esto es solo la ESTRUCTURA. Los datos reales nunca van al repositorio: se
 *   cargan con `bun run db:cargar` desde una carpeta fuera del repo.
 * - Los campos marcados SENSIBLE (teléfonos y contactos de personas) no se
 *   exponen en lecturas públicas salvo decisión explícita.
 * - Fechas en ISO 8601 (texto, UTC).
 */

const ahora = sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`;

/* ---------- Catálogos ---------- */

export const zonas = sqliteTable('zonas', {
	k: text('k').primaryKey(), // asu-norte, asu-centro, luque…
	nombre: text('nombre').notNull(),
	grupo: text('grupo').notNull(), // Asunción | Central
	/** Vacíos en zonas comodín como "Otra ciudad de Central". */
	lat: real('lat'),
	lng: real('lng'),
	zoom: integer('zoom')
});

export const tiposTarea = sqliteTable('tipos_tarea', {
	k: text('k').primaryKey(), // rescate, voluntarios, kits…
	nombre: text('nombre').notNull()
});

export const tiposOrganizacion = sqliteTable('tipos_organizacion', {
	k: text('k').primaryKey(), // parroquia, iglesia, ong…
	nombre: text('nombre').notNull()
});

export const estadosNovedad = sqliteTable('estados_novedad', {
	k: text('k').primaryKey(), // necesita, ya_no, lleno, cerrado…
	nombre: text('nombre').notNull()
});

/* ---------- Geografía ---------- */

export const barrios = sqliteTable(
	'barrios',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		nombre: text('nombre').notNull().unique(),
		zonaK: text('zona_k')
			.notNull()
			.references(() => zonas.k),
		/** Vacíos en 5 barrios que la fuente trae sin ubicación. */
		lat: real('lat'),
		lng: real('lng'),
		/** Anillos [lat, lng] en JSON. © colaboradores de OpenStreetMap (ODbL). */
		poligono: text('poligono')
	},
	(t) => [index('barrios_zona_idx').on(t.zonaK)]
);

/* ---------- Lugares donde hacen falta manos ---------- */

export const lugares = sqliteTable(
	'lugares',
	{
		id: text('id').primaryKey(),
		nombre: text('nombre').notNull(),
		tipoK: text('tipo_k')
			.notNull()
			.references(() => tiposTarea.k),
		estado: text('estado', { enum: ['activo', 'cerrado'] })
			.notNull()
			.default('activo'),
		zonaK: text('zona_k').references(() => zonas.k),
		barrioId: integer('barrio_id').references(() => barrios.id),
		/** Barrio escrito a mano cuando no está en la lista oficial. */
		barrioOtro: text('barrio_otro'),
		direccion: text('direccion'),
		mapaUrl: text('mapa_url'),
		lat: real('lat'),
		lng: real('lng'),
		queNecesitan: text('que_necesitan'),
		horario: text('horario'),
		/** SENSIBLE: nombres y teléfonos de personas. */
		contacto: text('contacto'),
		quienes: text('quienes'),
		fuente: text('fuente'),
		verificado: integer('verificado', { mode: 'boolean' }).notNull().default(false),
		oculto: integer('oculto', { mode: 'boolean' }).notNull().default(false),
		creado: text('creado').notNull().default(ahora),
		actualizado: text('actualizado').notNull().default(ahora)
	},
	(t) => [
		index('lugares_zona_idx').on(t.zonaK),
		index('lugares_barrio_idx').on(t.barrioId),
		index('lugares_estado_idx').on(t.estado, t.oculto)
	]
);

export const novedades = sqliteTable(
	'novedades',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		lugarId: text('lugar_id')
			.notNull()
			.references(() => lugares.id, { onDelete: 'cascade' }),
		estadoK: text('estado_k')
			.notNull()
			.references(() => estadosNovedad.k),
		texto: text('texto').notNull(),
		creado: text('creado').notNull().default(ahora)
	},
	(t) => [index('novedades_lugar_idx').on(t.lugarId, t.creado)]
);

/* ---------- Organizaciones, refugios, grupos y formularios ---------- */

export const organizaciones = sqliteTable(
	'organizaciones',
	{
		id: text('id').primaryKey(),
		nombre: text('nombre').notNull(),
		tipoK: text('tipo_k')
			.notNull()
			.references(() => tiposOrganizacion.k),
		zonaK: text('zona_k').references(() => zonas.k),
		barrioId: integer('barrio_id').references(() => barrios.id),
		/** Barrio escrito a mano cuando no está en la lista oficial. */
		barrioOtro: text('barrio_otro'),
		queHacen: text('que_hacen'),
		/** SENSIBLE: nombres y teléfonos de personas. */
		contacto: text('contacto'),
		redes: text('redes'),
		verificado: integer('verificado', { mode: 'boolean' }).notNull().default(false),
		oculto: integer('oculto', { mode: 'boolean' }).notNull().default(false),
		creado: text('creado').notNull().default(ahora)
	},
	(t) => [index('organizaciones_zona_idx').on(t.zonaK)]
);

/** Refugios oficiales de la Municipalidad de Asunción (datos de su matriz). */
export const refugios = sqliteTable('refugios', {
	id: text('id').primaryKey(),
	nombre: text('nombre').notNull(),
	grupo: text('grupo').notNull(), // NORTE | CHACARITA | SUR | OTRO
	sector: text('sector'),
	propietario: text('propietario'),
	familias: integer('familias'),
	/** SENSIBLE: nombres y teléfonos de personas. */
	contacto: text('contacto'),
	mapaUrl: text('mapa_url'),
	lat: real('lat'),
	lng: real('lng')
});

export const gruposWhatsapp = sqliteTable('grupos_whatsapp', {
	id: text('id').primaryKey(),
	nombre: text('nombre').notNull(),
	descripcion: text('descripcion'),
	/** SENSIBLE: quien tiene el link entra al grupo. */
	link: text('link').notNull(),
	fuente: text('fuente'),
	oculto: integer('oculto', { mode: 'boolean' }).notNull().default(false)
});

export const formularios = sqliteTable('formularios', {
	id: text('id').primaryKey(),
	nombre: text('nombre').notNull(),
	descripcion: text('descripcion'),
	link: text('link').notNull(),
	fuente: text('fuente'),
	oculto: integer('oculto', { mode: 'boolean' }).notNull().default(false)
});

/** Cifras oficiales del Portal Municipal. Una sola fila (id = 1). */
export const situacionOficial = sqliteTable('situacion_oficial', {
	id: integer('id').primaryKey(),
	familias: integer('familias').notNull(),
	refugios: integer('refugios').notNull(),
	fecha: text('fecha').notNull(), // tal cual la publica la fuente (ej. 18/12)
	fuente: text('fuente').notNull()
});
