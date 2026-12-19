export const ESTADOS_VOLUNTARIO = {
	pendiente: 'Nuevo',
	contactado: 'Contactado',
	activo: 'En equipo',
	baja: 'Dado de baja'
} as const;

export type EstadoVoluntario = keyof typeof ESTADOS_VOLUNTARIO;

export function esEstadoVoluntario(v: string): v is EstadoVoluntario {
	return Object.hasOwn(ESTADOS_VOLUNTARIO, v);
}

export const HORARIOS = ['Hoy', 'Entre semana', 'Fines de semana', 'Por turnos'] as const;
export const DISPONIBILIDADES = [...HORARIOS, 'No disponible'] as const;

export interface MiPerfil {
	zonaK: string;
	grupo: string | null;
	grupoId: string | null;
	estado: EstadoVoluntario;
	telefono: string;
	tieneVehiculo: boolean;
	radioKm: number | null;
	nombre: string;
	zona: string;
	categorias: string[];
	disponibilidad: string | null;
}

const claveInscripcion = 'kuarahy_voluntario';

export function tieneInscripcionLocal() {
	try {
		return localStorage.getItem(claveInscripcion) === '1';
	} catch {
		return false;
	}
}

export function recordarInscripcion(activa: boolean) {
	try {
		if (activa) localStorage.setItem(claveInscripcion, '1');
		else localStorage.removeItem(claveInscripcion);
	} catch {
		// La sesión sigue funcionando si el navegador bloquea el almacenamiento.
	}
}
