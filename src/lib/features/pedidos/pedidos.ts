export const ESTADOS_PEDIDO = {
	nuevo: 'Nuevo',
	alguien_va: 'Alguien va',
	resuelto: 'Resuelto',
	descartado: 'Descartado'
} as const;

export type EstadoPedido = keyof typeof ESTADOS_PEDIDO;

export function esEstadoPedido(v: string): v is EstadoPedido {
	return Object.hasOwn(ESTADOS_PEDIDO, v);
}
