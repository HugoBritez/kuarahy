import { env } from 'cloudflare:workers';
import { archivosPrivados } from '#lib/features/voluntarios/archivos.server.js';
import type { RequestHandler } from './$types';

const atender: RequestHandler = ({ locals, request, url }) =>
	archivosPrivados(env.ARCHIVOS, locals.usuario, request, url);

export { atender as GET, atender as POST, atender as DELETE };
