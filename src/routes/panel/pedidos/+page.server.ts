import { actualizarPedidoPanel, cargarPedidosPanel } from '#lib/features/pedidos/pedidos.server.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => cargarPedidosPanel(locals, url);

export const actions: Actions = {
	gestionar: async ({ locals, request }) =>
		actualizarPedidoPanel(locals, await request.formData())
};
