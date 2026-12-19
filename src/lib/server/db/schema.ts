import { sql } from 'drizzle-orm';
import {
	customType,
	index,
	integer,
	real,
	sqliteTable,
	text,
	uniqueIndex
} from 'drizzle-orm/sqlite-core';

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

/**
 * Contador anónimo de «Voy a ir» por lugar. `clave` es un hash sin datos
 * personales para evitar toques duplicados seguidos desde el mismo navegador.
 */
export const lugarCompromisos = sqliteTable(
	'lugar_compromisos',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		lugarId: text('lugar_id')
			.notNull()
			.references(() => lugares.id, { onDelete: 'cascade' }),
		clave: text('clave').notNull(),
		creado: text('creado').notNull().default(ahora)
	},
	(t) => [
		index('compromisos_lugar_idx').on(t.lugarId),
		uniqueIndex('compromisos_unico_idx').on(t.lugarId, t.clave)
	]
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
	responsableId: text('responsable_id').references(() => usuarios.id),
	zonaK: text('zona_k').references(() => zonas.k),
	categoria: text('categoria'),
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

/* ---------- Usuarios, sesiones y permisos ---------- */
/*
 * Las cuatro primeras tablas las usa Better Auth (ver src/lib/features/acceso/auth.server.ts,
 * donde se mapean sus nombres a los de acá). Los coordinadores entran con
 * Google; no hay contraseñas. Los voluntarios no tienen cuenta.
 *
 * Los roles y permisos NO viven en la base: están en src/lib/features/permisos/permisos.ts.
 * Una persona puede tener varias asignaciones (rol + zona + categoría).
 */

/** Fecha ISO 8601 en texto, que del lado de JS es un Date (lo pide Better Auth). */
const fecha = customType<{ data: Date; driverData: string }>({
	dataType: () => 'text',
	toDriver: (valor) => valor.toISOString(),
	fromDriver: (valor) => new Date(valor)
});

export const usuarios = sqliteTable('usuarios', {
	id: text('id').primaryKey(),
	nombre: text('nombre').notNull(),
	/** Siempre en minúsculas. */
	email: text('email').notNull().unique(),
	emailVerificado: integer('email_verificado', { mode: 'boolean' }).notNull().default(false),
	imagen: text('imagen'),
	/** Dar de baja a alguien: pierde todos los permisos y sus sesiones dejan de valer. */
	activo: integer('activo', { mode: 'boolean' }).notNull().default(true),
	creado: fecha('creado').notNull().default(ahora),
	actualizado: fecha('actualizado').notNull().default(ahora)
});

export const sesiones = sqliteTable(
	'sesiones',
	{
		id: text('id').primaryKey(),
		usuarioId: text('usuario_id')
			.notNull()
			.references(() => usuarios.id, { onDelete: 'cascade' }),
		token: text('token').notNull().unique(),
		expira: fecha('expira').notNull(),
		ip: text('ip'),
		navegador: text('navegador'),
		creado: fecha('creado').notNull().default(ahora),
		actualizado: fecha('actualizado').notNull().default(ahora)
	},
	(t) => [index('sesiones_usuario_idx').on(t.usuarioId)]
);

/** Vínculo con el proveedor de identidad (hoy solo Google). */
export const cuentas = sqliteTable(
	'cuentas',
	{
		id: text('id').primaryKey(),
		usuarioId: text('usuario_id')
			.notNull()
			.references(() => usuarios.id, { onDelete: 'cascade' }),
		/** Id de la persona en el proveedor. */
		cuentaId: text('cuenta_id').notNull(),
		proveedor: text('proveedor').notNull(), // google
		accessToken: text('access_token'),
		refreshToken: text('refresh_token'),
		idToken: text('id_token'),
		accessTokenExpira: fecha('access_token_expira'),
		refreshTokenExpira: fecha('refresh_token_expira'),
		scope: text('scope'),
		/** Better Auth la exige en el esquema; queda vacía porque no hay contraseñas. */
		password: text('password'),
		creado: fecha('creado').notNull().default(ahora),
		actualizado: fecha('actualizado').notNull().default(ahora)
	},
	(t) => [index('cuentas_usuario_idx').on(t.usuarioId)]
);

/** Valores temporales de Better Auth (estado del login con Google, códigos por email). */
export const verificaciones = sqliteTable(
	'verificaciones',
	{
		id: text('id').primaryKey(),
		identificador: text('identificador').notNull(),
		valor: text('valor').notNull(),
		expira: fecha('expira').notNull(),
		creado: fecha('creado').notNull().default(ahora),
		actualizado: fecha('actualizado').notNull().default(ahora)
	},
	(t) => [index('verificaciones_identificador_idx').on(t.identificador)]
);

/**
 * Qué rol tiene una persona y dónde. zona_k o categoria vacíos = todas.
 * Ejemplo: coordinador de zona, zona lambare, categoría vacía.
 */
export const asignaciones = sqliteTable(
	'asignaciones',
	{
		id: text('id').primaryKey(),
		usuarioId: text('usuario_id')
			.notNull()
			.references(() => usuarios.id, { onDelete: 'cascade' }),
		rol: text('rol').notNull(), // ver ROLES en src/lib/features/permisos/permisos.ts
		zonaK: text('zona_k').references(() => zonas.k),
		categoria: text('categoria'), // ver CATEGORIAS en src/lib/features/permisos/permisos.ts
		creadoPor: text('creado_por').references(() => usuarios.id),
		creado: text('creado').notNull().default(ahora)
	},
	(t) => [index('asignaciones_usuario_idx').on(t.usuarioId)]
);

/**
 * Invitaciones: la única forma de crear una cuenta. Se guarda solo el hash
 * del token; el link completo existe al crearla. Se acepta con una sesión de
 * Google del mismo email.
 */
export const invitaciones = sqliteTable(
	'invitaciones',
	{
		id: text('id').primaryKey(),
		/** Siempre en minúsculas. */
		email: text('email').notNull(),
		rol: text('rol').notNull(),
		zonaK: text('zona_k').references(() => zonas.k),
		categoria: text('categoria'),
		tokenHash: text('token_hash').notNull().unique(),
		/** Vacío solo en la del primer administrador, creada por script. */
		invitadoPor: text('invitado_por').references(() => usuarios.id),
		expira: text('expira').notNull(),
		aceptada: text('aceptada'),
		aceptadaPor: text('aceptada_por').references(() => usuarios.id),
		revocada: text('revocada'),
		creado: text('creado').notNull().default(ahora)
	},
	(t) => [
		index('invitaciones_email_idx').on(t.email),
		// Una sola invitación pendiente por email: invitar de nuevo reemplaza la anterior.
		uniqueIndex('invitaciones_pendiente_idx')
			.on(t.email)
			.where(sql`${t.aceptada} is null and ${t.revocada} is null`)
	]
);

/**
 * Registro de lo que pasó: altas, cambios, bajas y cada lectura de datos
 * sensibles. Solo se agregan filas; nunca se editan ni se borran.
 */
export const auditoria = sqliteTable(
	'auditoria',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		usuarioId: text('usuario_id').references(() => usuarios.id),
		/** Qué se tocó: lugar, novedad, invitacion, asignacion, usuario… */
		objeto: text('objeto').notNull(),
		registroId: text('registro_id'),
		/** invitacion.crear, asignacion.quitar, familia.ver… */
		accion: text('accion').notNull(),
		/** JSON con lo necesario para entender la acción sin ir a buscar el registro. */
		datos: text('datos', { mode: 'json' }).$type<Record<string, unknown>>(),
		ip: text('ip'),
		creado: text('creado').notNull().default(ahora)
	},
	(t) => [
		index('auditoria_registro_idx').on(t.objeto, t.registroId),
		index('auditoria_creado_idx').on(t.creado),
		index('auditoria_usuario_idx').on(t.usuarioId)
	]
);

/* ---------- Voluntarios y pedidos privados de familias ---------- */

/**
 * Inscripción pública de voluntarios sin cuenta. Nunca se expone en lecturas
 * públicas; el teléfono solo se lee con `voluntarios.ver_contactos` y queda
 * registrado en `auditoria`.
 */
export const voluntarios = sqliteTable(
	'voluntarios',
	{
		id: text('id').primaryKey(),
		/** SENSIBLE: nombre de la persona voluntaria. */
		nombre: text('nombre').notNull(),
		/** SENSIBLE: teléfono / WhatsApp, protegido por voluntarios.ver_contactos. */
		telefono: text('telefono').notNull(),
		zonaK: text('zona_k')
			.notNull()
			.references(() => zonas.k),
		/** Categoría principal (una de las 12 de CATEGORIAS) para filtrar por alcance. */
		categoria: text('categoria').notNull(),
		/** Todas las categorías elegidas de las 12 disponibles. */
		categorias: text('categorias', { mode: 'json' }).$type<string[]>().notNull(),
		disponibilidad: text('disponibilidad'),
		tieneVehiculo: integer('tiene_vehiculo', { mode: 'boolean' }).notNull().default(false),
		/** Datos privados de transporte, visibles solo con voluntarios.ver_contactos. */
		conductor: text('conductor'),
		licencia: text('licencia'),
		vencimientoLicencia: text('vencimiento_licencia'),
		licenciaDeclarada: integer('licencia_declarada', { mode: 'boolean' }),
		chapa: text('chapa'),
		radioKm: real('radio_km'),
		origenRadio: text('origen_radio', { enum: ['zona', 'punto'] }),
		radioLat: real('radio_lat'),
		radioLng: real('radio_lng'),
		lugarId: text('lugar_id').references(() => lugares.id, { onDelete: 'set null' }),
		consentimiento: integer('consentimiento', { mode: 'boolean' }).notNull(),
		usuarioId: text('usuario_id').references(() => usuarios.id).unique(),
		grupoId: text('grupo_id').references(() => gruposWhatsapp.id, { onDelete: 'set null' }),
		sesionHash: text('sesion_hash').unique(),
		sesionHasta: text('sesion_hasta'),
		estado: text('estado', { enum: ['pendiente', 'contactado', 'activo', 'baja'] })
			.notNull()
			.default('pendiente'),
		notas: text('notas'),
		creado: text('creado').notNull().default(ahora),
		actualizado: text('actualizado').notNull().default(ahora)
	},
	(t) => [
		index('voluntarios_alcance_idx').on(t.zonaK, t.categoria, t.estado),
		index('voluntarios_grupo_idx').on(t.grupoId, t.estado),
		index('voluntarios_creado_idx').on(t.creado)
	]
);

/**
 * Pedidos privados de ayuda de familias. Nunca van a la parte pública.
 * Estados: nuevo -> alguien_va -> resuelto | descartado.
 * Los datos personales de la familia requieren `familias.ver` y se auditan.
 */
export const pedidosFamilia = sqliteTable(
	'pedidos_familia',
	{
		id: text('id').primaryKey(),
		zonaK: text('zona_k')
			.notNull()
			.references(() => zonas.k),
		barrioId: integer('barrio_id').references(() => barrios.id),
		barrioOtro: text('barrio_otro'),
		categoria: text('categoria').notNull(),
		urgente: integer('urgente', { mode: 'boolean' }).notNull().default(false),
		/** SENSIBLE: nombre de contacto de la familia. */
		nombreContacto: text('nombre_contacto').notNull(),
		/** SENSIBLE: teléfono de contacto de la familia. */
		telefonoContacto: text('telefono_contacto').notNull(),
		cantidadPersonas: integer('cantidad_personas'),
		/** SENSIBLE: dirección o referencia exacta del domicilio. */
		direccion: text('direccion'),
		mapaUrl: text('mapa_url'),
		lat: real('lat'),
		lng: real('lng'),
		descripcion: text('descripcion').notNull(),
		fuente: text('fuente'),
		consentimiento: integer('consentimiento', { mode: 'boolean' }).notNull(),
		estado: text('estado', { enum: ['nuevo', 'alguien_va', 'resuelto', 'descartado'] })
			.notNull()
			.default('nuevo'),
		responsable: text('responsable'),
		asignadoPor: text('asignado_por').references(() => usuarios.id),
		notasCoordinacion: text('notas_coordinacion'),
		creado: text('creado').notNull().default(ahora),
		actualizado: text('actualizado').notNull().default(ahora)
	},
	(t) => [
		index('pedidos_alcance_idx').on(t.zonaK, t.categoria, t.estado),
		index('pedidos_estado_idx').on(t.estado, t.urgente, t.creado)
	]
);

/* ---------- Tareas operativas ---------- */

/**
 * Tareas que coordinación reparte entre voluntarios. Hoy nacen de un pedido
 * de familia; `pedidoId` queda vacío para reutilizar el modelo con
 * actividades (ver docs/hoja-de-ruta.md). Zona y categoría se copian del
 * origen para filtrar por alcance sin unir tablas.
 *
 * Estados: abierta -> cerrada | cancelada (y se puede reabrir con motivo).
 * El avance (pendiente, en curso, para verificar) sale de las participaciones.
 * `version` sube en cada edición para detectar cambios simultáneos.
 */
export const tareas = sqliteTable(
	'tareas',
	{
		id: text('id').primaryKey(),
		pedidoId: text('pedido_id').references(() => pedidosFamilia.id, { onDelete: 'cascade' }),
		zonaK: text('zona_k')
			.notNull()
			.references(() => zonas.k),
		categoria: text('categoria').notNull(),
		titulo: text('titulo').notNull(),
		instrucciones: text('instrucciones'),
		prioridad: text('prioridad', { enum: ['normal', 'alta', 'urgente'] })
			.notNull()
			.default('normal'),
		/** Fecha y hora límite en UTC (se carga y muestra en hora de Paraguay). */
		limite: text('limite'),
		responsableId: text('responsable_id').references(() => usuarios.id),
		grupoId: text('grupo_id').references(() => gruposWhatsapp.id, { onDelete: 'set null' }),
		estado: text('estado', { enum: ['abierta', 'cerrada', 'cancelada'] })
			.notNull()
			.default('abierta'),
		version: integer('version').notNull().default(1),
		creadoPor: text('creado_por').references(() => usuarios.id),
		creado: text('creado').notNull().default(ahora),
		actualizado: text('actualizado').notNull().default(ahora)
	},
	(t) => [
		index('tareas_pedido_idx').on(t.pedidoId, t.estado),
		index('tareas_alcance_idx').on(t.zonaK, t.categoria, t.estado),
		index('tareas_limite_idx').on(t.estado, t.limite)
	]
);

/**
 * Participación de una persona voluntaria en una tarea. Nunca se borra: un
 * rechazo o un retiro queda como historial y la persona se puede volver a
 * asignar con una fila nueva. Solo puede haber una participación vigente por
 * persona y tarea.
 */
export const tareaAsignaciones = sqliteTable(
	'tarea_asignaciones',
	{
		id: text('id').primaryKey(),
		tareaId: text('tarea_id')
			.notNull()
			.references(() => tareas.id, { onDelete: 'cascade' }),
		voluntarioId: text('voluntario_id')
			.notNull()
			.references(() => voluntarios.id, { onDelete: 'cascade' }),
		estado: text('estado', {
			enum: ['asignada', 'aceptada', 'en_curso', 'terminada', 'rechazada', 'retirada']
		})
			.notNull()
			.default('asignada'),
		/** Lo que la persona cuenta al terminar. Sin datos de la familia. */
		resultado: text('resultado'),
		/** Último motivo: rechazo, retiro o devolución para corregir. */
		motivo: text('motivo'),
		asignadoPor: text('asignado_por').references(() => usuarios.id),
		creado: text('creado').notNull().default(ahora),
		respondido: text('respondido'),
		actualizado: text('actualizado').notNull().default(ahora)
	},
	(t) => [
		index('tarea_asignaciones_tarea_idx').on(t.tareaId, t.estado),
		index('tarea_asignaciones_voluntario_idx').on(t.voluntarioId, t.estado),
		uniqueIndex('tarea_asignaciones_vigente_idx')
			.on(t.tareaId, t.voluntarioId)
			.where(sql`${t.estado} not in ('rechazada', 'retirada')`)
	]
);

/** Promesas anónimas. Solo lo recibido pasa al inventario. */
export const aportes = sqliteTable('aportes', {
	id: text('id').primaryKey(),
	propietario: text('propietario').notNull(),
	punto: text('punto').notNull().references(() => lugares.id),
	producto: text('producto').notNull(),
	categoria: text('categoria').notNull(),
	unidad: text('unidad').notNull(),
	cantidad: integer('cantidad').notNull(),
	recibido: integer('recibido').notNull().default(0),
	cancelado: integer('cancelado',{mode:'boolean'}).notNull().default(false),
	version: integer('version').notNull().default(0),
	creado: text('creado').notNull().default(ahora)
}, t => [index('aportes_dueno').on(t.propietario),index('aportes_punto').on(t.punto,t.cancelado)]);

/** Libro inmutable. Cada recepción inicia un lote. Un traslado produce dos asientos. */
export const movimientos = sqliteTable('movimientos', {
	id: text('id').primaryKey(),
	lote: text('lote').notNull(),
	punto: text('punto').notNull().references(() => lugares.id),
	producto: text('producto').notNull(),
	categoria: text('categoria').notNull(),
	unidad: text('unidad').notNull(),
	vence: text('vence'),
	tipo: text('tipo').notNull(),
	cantidad: integer('cantidad').notNull(),
	fisico: integer('fisico').notNull(),
	reservado: integer('reservado').notNull(),
	pedido: text('pedido').references(() => pedidosFamilia.id),
	aporte: text('aporte').references(() => aportes.id),
	motivo: text('motivo').notNull(),
	actor: text('actor').notNull().references(() => usuarios.id),
	creado: text('creado').notNull().default(ahora)
}, t => [index('movimientos_lote').on(t.lote,t.punto),index('movimientos_punto').on(t.punto,t.categoria)]);
