/*
 * Qué puede hacer cada persona del equipo coordinador.
 *
 * Los roles y permisos viven acá, en código, y no en la base: cambiar un rol
 * es un cambio de código que pasa por un PR. Este archivo se puede importar
 * desde el navegador (solo para mostrar u ocultar cosas); la regla de verdad
 * se aplica en el servidor, en src/lib/server/permisos.ts.
 *
 * Una persona tiene una o más asignaciones: un rol en una zona y una
 * categoría. Zona o categoría vacías quieren decir "todas".
 */

export const PERMISOS = [
	'lugares.editar', // lugares, novedades y organizaciones
	'lugares.ver_contactos', // SENSIBLE: teléfonos y nombres de personas de lugares y organizaciones
	'refugios.editar',
	'grupos.editar', // SENSIBLE: los links de WhatsApp dan acceso a los grupos
	'situacion.editar', // cifras oficiales
	'voluntarios.ver',
	'voluntarios.ver_contactos', // SENSIBLE: cada lectura queda registrada
	'voluntarios.editar',
	'familias.ver', // SENSIBLE: cada lectura queda registrada
	'familias.editar',
	'pedidos.ver',
	'pedidos.gestionar',
	'donaciones.ver',
	'donaciones.gestionar',
	'actividades.gestionar',
	'equipo.gestionar', // invitar gente, cambiar y quitar asignaciones
	'auditoria.ver'
] as const;

export type Permiso = (typeof PERMISOS)[number];

export function esPermiso(valor: unknown): valor is Permiso {
	return typeof valor === 'string' && (PERMISOS as readonly string[]).includes(valor);
}

export const PERMISO_INFO: Record<Permiso, { etiqueta: string; sensible?: true }> = {
	'lugares.editar': { etiqueta: 'Cargar y editar lugares, novedades y organizaciones' },
	'lugares.ver_contactos': { etiqueta: 'Ver contactos de lugares y organizaciones', sensible: true },
	'refugios.editar': { etiqueta: 'Editar refugios' },
	'grupos.editar': { etiqueta: 'Ver y editar grupos de WhatsApp', sensible: true },
	'situacion.editar': { etiqueta: 'Actualizar las cifras oficiales' },
	'voluntarios.ver': { etiqueta: 'Ver voluntarios' },
	'voluntarios.ver_contactos': { etiqueta: 'Ver teléfonos y datos de transporte de voluntarios', sensible: true },
	'voluntarios.editar': { etiqueta: 'Editar voluntarios' },
	'familias.ver': { etiqueta: 'Ver familias', sensible: true },
	'familias.editar': { etiqueta: 'Registrar y editar familias', sensible: true },
	'pedidos.ver': { etiqueta: 'Ver pedidos de ayuda' },
	'pedidos.gestionar': { etiqueta: 'Asignar y cerrar pedidos de ayuda' },
	'donaciones.ver': { etiqueta: 'Ver donaciones e inventario' },
	'donaciones.gestionar': { etiqueta: 'Registrar donaciones y entregas' },
	'actividades.gestionar': { etiqueta: 'Crear y editar actividades' },
	'equipo.gestionar': { etiqueta: 'Invitar gente y cambiar permisos' },
	'auditoria.ver': { etiqueta: 'Ver el registro de cambios' }
};

/** Un permiso que no sirve sin otro: hacer algo supone poder verlo. */
const REQUIERE: Partial<Record<Permiso, readonly Permiso[]>> = {
	'voluntarios.ver_contactos': ['voluntarios.ver'],
	'voluntarios.editar': ['voluntarios.ver'],
	'familias.editar': ['familias.ver'],
	'pedidos.gestionar': ['pedidos.ver'],
	'donaciones.gestionar': ['donaciones.ver']
};

function completar(permisos: readonly Permiso[]): readonly Permiso[] {
	const todos = new Set(permisos);
	for (const p of permisos) for (const r of REQUIERE[p] ?? []) todos.add(r);
	return PERMISOS.filter((p) => todos.has(p));
}

export const ROLES_CLAVES = [
	'administrador',
	'coordinador_general',
	'coordinador_zona',
	'carga_datos',
	'lectura'
] as const;

export type Rol = (typeof ROLES_CLAVES)[number];

export function esRol(valor: unknown): valor is Rol {
	return typeof valor === 'string' && (ROLES_CLAVES as readonly string[]).includes(valor);
}

export interface RolInfo {
	etiqueta: string;
	descripcion: string;
	/** Los roles globales valen para todas las zonas y categorías: no se les asigna una. */
	global: boolean;
	permisos: readonly Permiso[];
}

const OPERACION: Permiso[] = [
	'lugares.editar',
	'lugares.ver_contactos',
	'refugios.editar',
	'grupos.editar',
	'voluntarios.ver_contactos',
	'voluntarios.editar',
	'familias.editar',
	'pedidos.gestionar',
	'donaciones.gestionar',
	'actividades.gestionar'
];

export const ROLES: Record<Rol, RolInfo> = {
	administrador: {
		etiqueta: 'Administrador',
		descripcion: 'Todo, incluido invitar gente, cambiar permisos y ver el registro de cambios.',
		global: true,
		permisos: PERMISOS
	},
	coordinador_general: {
		etiqueta: 'Coordinador general',
		descripcion: 'Opera todo en todas las zonas. No maneja el equipo.',
		global: true,
		permisos: completar([...OPERACION, 'situacion.editar'])
	},
	coordinador_zona: {
		etiqueta: 'Coordinador de zona',
		descripcion:
			'Opera todo en su zona y categoría, incluidos los datos de familias y voluntarios.',
		global: false,
		permisos: completar(OPERACION)
	},
	carga_datos: {
		etiqueta: 'Carga de datos',
		descripcion: 'Carga lugares, novedades, refugios y actividades. No ve datos personales.',
		global: false,
		permisos: completar([
			'lugares.editar',
			'refugios.editar',
			'actividades.gestionar',
			'pedidos.ver',
			'donaciones.ver'
		])
	},
	lectura: {
		etiqueta: 'Solo lectura',
		descripcion: 'Mira pedidos, donaciones y voluntarios sin datos personales ni cambios.',
		global: false,
		permisos: completar(['pedidos.ver', 'donaciones.ver', 'voluntarios.ver'])
	}
};

/** Las 12 categorías de trabajo del documento de Levantamos Paraguay. */
export const CATEGORIAS = {
	alimentacion: 'Alimentación (ollas y comedores)',
	ropa: 'Ropa y primera necesidad',
	salud: 'Salud',
	construccion: 'Construcción y reconstrucción',
	limpieza: 'Limpieza',
	animales: 'Protección y rescate animal',
	rescates: 'Evacuaciones y rescates',
	servicios: 'Servicios públicos',
	agua: 'Agua y saneamiento',
	logistica: 'Logística y transporte',
	comunicacion: 'Comunicación y tecnología',
	social: 'Asistencia social y recreación'
} as const;

export type Categoria = keyof typeof CATEGORIAS;

export function esCategoria(valor: unknown): valor is Categoria {
	return typeof valor === 'string' && Object.hasOwn(CATEGORIAS, valor);
}

/** Dónde vale algo. null = todas. */
export interface Alcance {
	zonaK: string | null;
	categoria: string | null;
}

/** Una asignación ya resuelta: lo que la persona puede hacer y dónde. */
export interface Acceso extends Alcance {
	rol: Rol;
	permisos: readonly Permiso[];
}

function cubre(acceso: Alcance, donde: Partial<Alcance>): boolean {
	const zonaOk = acceso.zonaK === null || (donde.zonaK != null && acceso.zonaK === donde.zonaK);
	const categoriaOk =
		acceso.categoria === null || (donde.categoria != null && acceso.categoria === donde.categoria);
	return zonaOk && categoriaOk;
}

/**
 * Si los accesos permiten `permiso`. Sin `donde`, alcanza con tenerlo en
 * algún lado (para mostrar un menú); con `donde`, tiene que cubrir esa zona
 * y categoría (un acceso a una sola zona no cubre algo sin zona).
 */
export function puede(accesos: readonly Acceso[], permiso: Permiso, donde?: Partial<Alcance>) {
	return accesos.some((a) => a.permisos.includes(permiso) && (!donde || cubre(a, donde)));
}

/** Las zonas donde vale `permiso`: 'todas' o la lista (vacía si no lo tiene). */
export function zonasCon(accesos: readonly Acceso[], permiso: Permiso): 'todas' | string[] {
	const con = accesos.filter((a) => a.permisos.includes(permiso));
	if (con.some((a) => a.zonaK === null)) return 'todas';
	return [...new Set(con.map((a) => a.zonaK as string))];
}

/** Nadie da lo que no tiene: para dar un rol en un lugar hay que tener todos sus permisos ahí. */
export function puedeDar(accesos: readonly Acceso[], rol: Rol, donde: Alcance): boolean {
	return (
		puede(accesos, 'equipo.gestionar') &&
		ROLES[rol].permisos.every((p) => puede(accesos, p, donde))
	);
}
