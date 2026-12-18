import type { Acceso } from '#lib/features/permisos/permisos.js';
import type { Auth } from '#lib/features/acceso/auth.server.js';
import type { Db } from '#lib/server/db/index.js';

// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		// interface Error {}
		interface Locals {
			db: Db;
			auth: Auth;
			/** La persona con sesión iniciada, o null. */
			usuario: { id: string; nombre: string; email: string; imagen: string | null } | null;
			/** Qué puede hacer y dónde. Vacío sin sesión. Ver src/lib/features/permisos/permisos.ts. */
			accesos: Acceso[];
			ip: string | null;
		}
		// interface PageData {}
		// interface PageState {}
	}
}

export {};
