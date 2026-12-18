import { cargarInicio } from '#lib/features/panel/panel.server.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => cargarInicio(locals);
