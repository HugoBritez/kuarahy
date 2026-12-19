import { and, eq, gt, isNull, ne } from 'drizzle-orm';
import type { Cookies } from '@sveltejs/kit';
import { voluntarios as v } from '#lib/server/db/schema.js';
import { hashToken, tokenNuevo } from '#lib/shared/server/tokens.server.js';

const cookie = 'kuarahy_voluntariado';
const duracion = 30 * 86400;
const hasta = (segundos: number) => new Date(Date.now() + segundos * 1000).toISOString();

export async function nuevaSesion() {
	const token = tokenNuevo();
	return { token, campos: { sesionHash: await hashToken(token), sesionHasta: hasta(duracion) } };
}

export function guardarSesion(cookies: Cookies, url: URL, token: string) {
	cookies.set(cookie, token, {
		path: '/', sameSite: 'lax', httpOnly: true, secure: url.protocol === 'https:', maxAge: duracion
	});
}

export async function condicionSesion(cookies: Cookies) {
	const token = cookies.get(cookie);
	if (!token) return null;
	return and(isNull(v.usuarioId), eq(v.sesionHash, await hashToken(token)), gt(v.sesionHasta, new Date().toISOString()), ne(v.estado, 'baja'))!;
}

export async function salir(locals: App.Locals, cookies: Cookies) {
	const condicion = await condicionSesion(cookies);
	if (condicion) await locals.db.update(v).set({ sesionHash: null, sesionHasta: null }).where(condicion);
	cookies.delete(cookie, { path: '/' });
}

// La cuenta tiene prioridad sobre una inscripción local en un equipo compartido.
export async function accesoVoluntario(locals: App.Locals, cookies: Cookies) {
	if (locals.usuario) {
		const cuenta = eq(v.usuarioId, locals.usuario.id);
		const [fila] = await locals.db.select({ estado: v.estado }).from(v).where(cuenta).limit(1);
		if (fila) return { condicion: and(cuenta, ne(v.estado, 'baja')), vinculada: true, baja: fila.estado === 'baja' };
	}
	return { condicion: await condicionSesion(cookies), vinculada: false, baja: false };
}
