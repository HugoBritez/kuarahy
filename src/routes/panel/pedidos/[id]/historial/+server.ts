import { error, json } from '@sveltejs/kit';
import { cargarHistorialPedido } from '#lib/features/pedidos/pedidos.server.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, params }) => {
	const historial = await cargarHistorialPedido(locals, params.id);
	if (!historial) error(404, 'Pedido no disponible');
	return json(historial, { headers: { 'cache-control': 'private, no-store' } });
};
