import { cargarPanel } from '#lib/features/panel/panel.server.js';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals, url }) => cargarPanel(locals, url);
