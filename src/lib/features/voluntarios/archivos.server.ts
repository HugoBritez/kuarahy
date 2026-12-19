import type { R2Bucket } from '@cloudflare/workers-types';
import { json } from '@sveltejs/kit';
import { MAX_ARCHIVOS, MAX_BYTES, TIPOS, type Archivo } from './archivos';

const privado = { 'cache-control': 'private, no-store' };
const respuesta = (data: unknown, status = 200) => json(data, { status, headers: privado });

function tipoArchivo(bytes: Uint8Array) {
	const empieza = (...firma: number[]) => firma.every((b, i) => bytes[i] === b);
	if (empieza(37, 80, 68, 70, 45)) return 'application/pdf';
	if (empieza(255, 216, 255)) return 'image/jpeg';
	if (empieza(137, 80, 78, 71, 13, 10, 26, 10)) return 'image/png';
	if (empieza(82, 73, 70, 70) && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') return 'image/webp';
	return null;
}

export async function archivosPrivados(bucket: R2Bucket, usuario: App.Locals['usuario'], request: Request, url: URL) {
	if (!usuario) return respuesta(null, 401);
	const metodo = request.method;
	if (metodo !== 'GET' && request.headers.get('origin') !== url.origin) return respuesta(null, 403);
	const prefijo = 'perfiles/' + encodeURIComponent(usuario.id) + '/';
	const id = url.searchParams.get('id');
	if (id !== null) {
		if (!/^[0-9]+$/.test(id) || Number(id) >= MAX_ARCHIVOS || id !== String(Number(id))) return respuesta(null, 404);
		const clave = prefijo + id;
		if (metodo === 'DELETE') {
			await bucket.delete(clave);
			return respuesta(null);
		}
		if (metodo !== 'GET') return respuesta(null, 405);
		const objeto = await bucket.get(clave);
		if (!objeto) return respuesta(null, 404);
		const nombre = objeto.customMetadata?.nombre ?? 'archivo';
		return new Response(await objeto.arrayBuffer(), { headers: {
			...privado,
			'content-disposition': "attachment; filename*=UTF-8''" + nombre,
			'content-type': 'application/octet-stream',
			'x-content-type-options': 'nosniff'
		} });
	}

	if (metodo === 'GET') {
		const lista = await bucket.list({ prefix: prefijo, limit: MAX_ARCHIVOS, include: ['customMetadata'] });
		return respuesta(lista.objects.map((o): Archivo => ({
			id: o.key.slice(prefijo.length), nombre: decodeURIComponent(o.customMetadata?.nombre ?? 'archivo'), bytes: o.size
		})));
	}
	if (metodo !== 'POST') return respuesta(null, 405);
	const longitud = Number(request.headers.get('content-length'));
	if (!Number.isInteger(longitud) || longitud < 1 || longitud > MAX_BYTES) return respuesta(null, 413);
	const tipo = request.headers.get('content-type') ?? '';
	if (!TIPOS.includes(tipo)) return respuesta(null, 415);
	let nombre: string;
	try {
		nombre = decodeURIComponent(request.headers.get('x-nombre') ?? '').trim();
	} catch { return respuesta(null, 400); }
	if (!nombre || nombre.length > 120 || /[\\/\p{Cc}\p{Cf}]/u.test(nombre)) return respuesta(null, 400);
	const datos = new Uint8Array(await request.arrayBuffer());
	if (datos.length !== longitud || tipoArchivo(datos) !== tipo) return respuesta(null, 415);
	const extensiones: Record<string, string[]> = {
		'application/pdf': ['pdf'], 'image/jpeg': ['jpg', 'jpeg'], 'image/png': ['png'], 'image/webp': ['webp']
	};
	if (!extensiones[tipo].includes(nombre.split('.').pop()?.toLowerCase() ?? '')) return respuesta(null, 415);
	const metadatos = { nombre: encodeURIComponent(nombre).replaceAll("'", '%27') };
	// Las escrituras condicionales evitan sobrescribir otra carga simultánea.
	const lista = await bucket.list({ prefix: prefijo, limit: MAX_ARCHIVOS });
	for (let i = 0; i < MAX_ARCHIVOS; i++) {
		const clave = prefijo + i;
		if (lista.objects.some(o => o.key === clave)) continue;
		const creado = await bucket.put(clave, datos, {
			onlyIf: { etagDoesNotMatch: '*' }, customMetadata: metadatos
		});
		if (creado) return respuesta({ id: String(i), nombre, bytes: datos.length }, 201);
	}
	return respuesta(null, 409);
}
