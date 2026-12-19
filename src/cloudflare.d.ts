// Bindings y secretos del Worker (ver wrangler.jsonc). Los secretos van en
// .dev.vars en local y con `wrangler secret put` en producción.
declare module 'cloudflare:workers' {
	export const env: {
		ARCHIVOS: import('@cloudflare/workers-types').R2Bucket;
		DB: import('@cloudflare/workers-types').D1Database;
		BETTER_AUTH_SECRET: string;
		GOOGLE_CLIENT_ID: string;
		GOOGLE_CLIENT_SECRET: string;
	};
}
