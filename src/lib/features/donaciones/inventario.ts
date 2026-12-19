export const productos: Record<string, string> = {
	Arroz: 'alimentacion',
	Fideos: 'alimentacion',
	Aceite: 'alimentacion',
	Leche: 'alimentacion',
	Harina: 'alimentacion',
	Azúcar: 'alimentacion',
	Yerba: 'alimentacion',
	Conservas: 'alimentacion',
	'Kit de alimentos': 'alimentacion',
	'Agua potable': 'agua',
	Ropa: 'ropa',
	Calzado: 'ropa',
	Frazadas: 'ropa',
	Colchones: 'ropa',
	Pañales: 'ropa',
	'Kit de higiene': 'ropa',
	'Kit de limpieza': 'limpieza',
	Lavandina: 'limpieza',
	Jabón: 'limpieza',
	Botiquín: 'salud',
	'Alimento para animales': 'animales',
	'Materiales de construcción': 'construccion'
};
export const unidades = [
	'paquetes',
	'unidades',
	'kg',
	'litros',
	'botellas',
	'cajas',
	'bolsas',
	'pares',
	'kits'
];
export const opciones = (lista: string[]) => lista.map((value) => ({ value, label: value }));
export function esPunto(l: { tipoK: string; nombre: string; queNecesitan: string | null }) {
	return (
		['olla', 'kits', 'acopio'].includes(l.tipoK) ||
		/\b(acopio|donaciones|donación|víveres|viveres|alimentos|ropa|frazadas|agua potable)\b/i.test(
			l.nombre + ' ' + (l.queNecesitan ?? '')
		)
	);
}
export function cantidadValida(n: number) {
	return Number.isSafeInteger(n) && n > 0 && n <= 999999;
}
export function hoy() {
	return new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Asuncion' }).format(new Date());
}
export const acciones: Record<string, string> = {
	cancelar: 'Cancelar pendiente',
	entrada: 'Registrar entrada',
	recibir: 'Confirmar recepción',
	reservar: 'Reservar',
	liberar: 'Liberar reserva',
	entregar: 'Entregar',
	distribuir: 'Entregar reserva',
	trasladar: 'Trasladar',
	traslado: 'Entrada por traslado',
	perdida: 'Registrar pérdida',
	sumar: 'Ajustar en más',
	restar: 'Ajustar en menos'
};
export function cambio(
	tipo: string,
	n: number,
	stock: { fisico: number; reservado: number; vence: string | null },
	reservaPedido: number
) {
	if (!cantidadValida(n)) return null;
	if (
		stock.vence &&
		stock.vence < hoy() &&
		['reservar', 'distribuir', 'entregar', 'trasladar'].includes(tipo)
	)
		return null;
	const disponible = stock.fisico - stock.reservado;
	switch (tipo) {
		case 'reservar':
			return n <= disponible ? [0, n] : null;
		case 'liberar':
			return n <= reservaPedido ? [0, -n] : null;
		case 'distribuir':
			return n <= reservaPedido ? [-n, -n] : null;
		case 'sumar':
			return [n, 0];
		case 'entregar':
		case 'trasladar':
		case 'perdida':
		case 'restar':
			return n <= disponible ? [-n, 0] : null;
		default:
			return null;
	}
}

export function medida(n: number, u: string) {
	const singular: Record<string, string> = {
		paquetes: 'paquete',
		unidades: 'unidad',
		litros: 'litro',
		botellas: 'botella',
		cajas: 'caja',
		bolsas: 'bolsa',
		pares: 'par',
		kits: 'kit'
	};
	return n + ' ' + (n === 1 ? (singular[u] ?? u) : u);
}
