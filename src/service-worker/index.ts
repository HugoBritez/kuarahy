import { dev, version } from '$app/env';
import { immutable } from '$app/manifest';

const worker = self as unknown as ServiceWorkerGlobalScope;
const prefix = 'kuarahy-public-';
const name = prefix + version;
const files = new Set([
	...immutable.map(({ path }) => new URL(path, worker.location.origin).pathname),
	'/manifest.webmanifest', '/icons/kuarahy.svg', '/icons/180.png', '/icons/192.png', '/icons/512.png'
]);

// Solo HTML público de la misma compilación. Nunca guardar respuestas de acciones,
// navegaciones del panel, servicios de autenticación ni imágenes de terceros.
async function snapshot(cache: Cache, response: Response) {
	if (!response.ok || response.redirected || response.headers.get('x-kuarahy-public') !== version ||
		!response.headers.get('content-type')?.includes('text/html')) return;
	const html = await response.text();
	const headers = new Headers(response.headers);
	for (const key of ['content-encoding', 'content-length', 'etag', 'vary']) headers.delete(key);
	await cache.put('/', new Response(html.replace('<head>', '<head><meta name="kuarahy-offline" content="1">'), { headers }));
}

worker.addEventListener('install', (event) => {
	if (dev) return;
	event.waitUntil((async () => {
		const cache = await caches.open(name);
		await cache.addAll([...files]);
		await snapshot(cache, await fetch('/', { credentials: 'omit', cache: 'no-store' }));
		if (!(await cache.match('/'))) throw new Error('El mapa público no está disponible');
	})());
});

worker.addEventListener('activate', (event) => {
	if (dev) return;
	event.waitUntil((async () => {
		for (const key of await caches.keys()) {
			if (key.startsWith(prefix) && key !== name) await caches.delete(key);
		}
		await worker.clients.claim();
	})());
});

worker.addEventListener('fetch', (event) => {
	const { request } = event;
	const url = new URL(request.url);
	if (dev || request.method !== 'GET' || url.origin !== worker.location.origin) return;
	if (files.has(url.pathname) && !url.search) {
		event.respondWith(caches.open(name).then(async cache => (await cache.match(request)) ?? fetch(request)));
		return;
	}
	if (request.mode !== 'navigate' || url.pathname !== '/') return;
	event.respondWith((async () => {
		const cache = await caches.open(name);
		try {
			const response = await fetch(request, { signal: AbortSignal.timeout(8500) });
			if (response.status < 500) {
				if (!url.search) event.waitUntil(snapshot(cache, response.clone()).catch(() => {}));
				return response;
			}
			return (await cache.match('/')) ?? response;
		} catch {
			return (await cache.match('/')) ?? Response.error();
		}
	})());
});

worker.addEventListener('message', (event) => {
	if (dev || event.data !== 'actualizar-mapa') return;
	event.waitUntil((async () => {
		const cache = await caches.open(name);
		await snapshot(cache, await fetch('/', { credentials: 'omit', cache: 'no-store' }));
	})());
});
