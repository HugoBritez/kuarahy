import type { Categoria } from '#lib/features/permisos/permisos.js';

/** Límites geográficos de Paraguay para validar coordenadas ingresadas. */
const PY_BOUNDS = {
	minLat: -28,
	maxLat: -22,
	minLng: -63,
	maxLng: -54
} as const;

export function coordenadasEnParaguay(lat: number, lng: number): boolean {
	return (
		Number.isFinite(lat) &&
		Number.isFinite(lng) &&
		lat > PY_BOUNDS.minLat &&
		lat < PY_BOUNDS.maxLat &&
		lng > PY_BOUNDS.minLng &&
		lng < PY_BOUNDS.maxLng
	);
}

/**
 * Extrae coordenadas [lat, lng] desde un link de Google Maps, OpenStreetMap o
 * un par "lat, lng" pegado directamente. Valida que caiga dentro de Paraguay.
 */
export function extraerCoordenadasMaps(
	entrada: string | null | undefined
): { lat: number; lng: number } | null {
	if (!entrada) return null;
	const limpio = entrada.trim();
	if (!limpio) return null;

	let texto = limpio;
	try {
		texto = decodeURIComponent(limpio);
	} catch {
		// Si trae % mal formado usamos la cadena original.
	}

	const patrones = [
		/[?&](?:q|query|ll|center)=(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/i,
		/@(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/,
		/!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/,
		/#map=\d+\/(-?\d{1,2}\.\d+)\/(-?\d{1,3}\.\d+)/,
		/^\s*(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)\s*$/
	];

	for (const patron of patrones) {
		const m = texto.match(patron);
		if (m) {
			const lat = Number(m[1]);
			const lng = Number(m[2]);
			if (coordenadasEnParaguay(lat, lng)) {
				return {
					lat: Math.round(lat * 1e6) / 1e6,
					lng: Math.round(lng * 1e6) / 1e6
				};
			}
		}
	}
	return null;
}

export function armarLinkMaps(lat: number, lng: number): string {
	return `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`;
}

/** Formatea enteros al estilo de Paraguay (10.028). */
export function formatoNumero(valor: number): string {
	return new Intl.NumberFormat('es-PY').format(valor);
}

/** Texto breve de tiempo relativo en español ("hace 2 h", "hace 3 días"). */
export function tiempoRelativo(iso: string | null | undefined, ahoraMs = Date.now()): string {
	if (!iso) return '';
	const t = Date.parse(iso);
	if (!Number.isFinite(t)) return '';
	const diffSeg = Math.max(0, Math.floor((ahoraMs - t) / 1000));
	if (diffSeg < 90) return 'recién';
	const min = Math.floor(diffSeg / 60);
	if (min < 60) return `hace ${min} min`;
	const hs = Math.floor(min / 60);
	if (hs < 24) return `hace ${hs} h`;
	const dias = Math.floor(hs / 24);
	if (dias === 1) return 'ayer';
	if (dias < 30) return `hace ${dias} días`;
	const fecha = new Date(t);
	return `${fecha.getDate()}/${fecha.getMonth() + 1}`;
}

/**
 * Regla no negociable: no publicar alias bancarios ni cuentas de transferencia
 * a nombre de personas en textos públicos.
 */
const PATRON_TRANSFERENCIA =
	/\b(alias\s*[:=]|\bcbu\b|\bsipap\b|cuenta\s+(corriente|de\s+ahorro)|transferir\s+a|giros?\s+tigo\s+al)\b/i;

export function validarTextoPublico(texto: string): string | null {
	if (PATRON_TRANSFERENCIA.test(texto)) {
		return 'Por regla de seguridad no publicamos alias, cuentas bancarias ni giros a nombre de personas.';
	}
	return null;
}

/** Limpia un teléfono de Paraguay y devuelve un enlace wa.me válido si aplica. */
export function linkWhatsappTelefono(telefono: string): string | null {
	const digitos = telefono.replace(/\D+/g, '');
	if (digitos.length < 8) return null;
	if (digitos.startsWith('595')) return `https://wa.me/${digitos}`;
	if (digitos.startsWith('09')) return `https://wa.me/595${digitos.slice(1)}`;
	if (digitos.startsWith('9') && digitos.length === 9) return `https://wa.me/595${digitos}`;
	return `https://wa.me/${digitos}`;
}

/** Vincula cada tipo de tarea pública con una de las 12 categorías operativas. */
export function tareaACategoria(tipoK: string): Categoria | null {
	switch (tipoK) {
		case 'olla':
			return 'alimentacion';
		case 'kits':
			return 'ropa';
		case 'salud':
			return 'salud';
		case 'construccion':
			return 'construccion';
		case 'limpieza':
			return 'limpieza';
		case 'animales':
			return 'animales';
		case 'rescate':
			return 'rescates';
		case 'transporte':
			return 'logistica';
		case 'albergue':
		case 'voluntarios':
			return 'social';
		default:
			return null;
	}
}

export type TonoTarea = 'urgente' | 'calido' | 'azul' | 'bosque';

export function tonoDeTarea(tipoK: string): TonoTarea {
	if (tipoK === 'rescate' || tipoK === 'salud') return 'urgente';
	if (tipoK === 'olla' || tipoK === 'voluntarios' || tipoK === 'albergue') return 'calido';
	if (tipoK === 'animales' || tipoK === 'limpieza') return 'bosque';
	return 'azul';
}

export function claseChipTarea(tipoK: string): string {
	if (tipoK === 'rescate') {
		return 'bg-danger-soft text-danger-soft-foreground';
	}
	return 'bg-default text-default-foreground';
}

export function colorPinTarea(tipoK: string): string {
	if (tipoK === 'rescate') return '#dc2626';
	return '#18181b';
}

export function claseEstadoNovedad(estadoK: string): string {
	if (estadoK === 'necesita' || estadoK === 'reabre') return 'text-danger font-semibold';
	if (estadoK === 'cerrado' || estadoK === 'ya_no' || estadoK === 'lleno')
		return 'text-muted font-medium';
	return 'text-foreground font-semibold';
}
