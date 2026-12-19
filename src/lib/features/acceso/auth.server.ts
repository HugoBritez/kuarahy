import { getRequestEvent } from '$app/server';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { APIError, getOAuthState } from 'better-auth/api';
import { sveltekitCookies } from 'better-auth/svelte-kit';
import { and, eq, gt, isNull } from 'drizzle-orm';
import type { Db } from '#lib/server/db/index.js';
import { cuentas, invitaciones, sesiones, usuarios, verificaciones } from '#lib/server/db/schema.js';

export interface EnvAuth {
	BETTER_AUTH_SECRET: string;
	GOOGLE_CLIENT_ID: string;
	GOOGLE_CLIENT_SECRET: string;
}

/** Si hay una invitación pendiente y vigente para ese email. */
export async function hayInvitacionPendiente(db: Db, email: string) {
	const [fila] = await db
		.select({ id: invitaciones.id })
		.from(invitaciones)
		.where(
			and(
				eq(invitaciones.email, email.trim().toLowerCase()),
				isNull(invitaciones.aceptada),
				isNull(invitaciones.revocada),
				gt(invitaciones.expira, new Date().toISOString())
			)
		)
		.limit(1);
	return Boolean(fila);
}

/*
 * Better Auth se arma en cada request porque en Workers la base (D1) recién
 * existe dentro del request. Es barato: no abre conexiones.
 *
 * - Se entra solo con Google; no hay contraseñas.
 * - Ayudar permite crear cuentas sin rol. El panel exige una asignación.
 * - Una persona dada de baja (usuarios.activo = false) no puede iniciar sesión.
 */
export function crearAuth(env: EnvAuth, db: Db, origen: string) {
	return betterAuth({
		baseURL: origen,
		secret: env.BETTER_AUTH_SECRET,
		trustedOrigins: [origen],
		database: drizzleAdapter(db, {
			provider: 'sqlite',
			schema: { usuarios, sesiones, cuentas, verificaciones }
		}),
		user: {
			modelName: 'usuarios',
			fields: {
				name: 'nombre',
				emailVerified: 'emailVerificado',
				image: 'imagen',
				createdAt: 'creado',
				updatedAt: 'actualizado'
			},
			additionalFields: {
				activo: { type: 'boolean', input: false, defaultValue: true, required: false }
			},
			async validateUserInfo({ user, source }) {
				if (source.action !== 'create-user') return;
				const estado = await getOAuthState();
				if (estado?.callbackURL === '/?ayudar=google' && user.emailVerified) return;
				if (!user.email || !(await hayInvitacionPendiente(db, user.email))) {
					return {
						error: 'sin_invitacion',
						errorDescription: 'Para entrar necesitás una invitación del equipo coordinador.'
					};
				}
			}
		},
		session: {
			modelName: 'sesiones',
			fields: {
				userId: 'usuarioId',
				expiresAt: 'expira',
				ipAddress: 'ip',
				userAgent: 'navegador',
				createdAt: 'creado',
				updatedAt: 'actualizado'
			},
			// Una semana, renovada con el uso. Quien maneja datos de familias no
			// debería quedar con la sesión abierta para siempre en un celular prestado.
			expiresIn: 60 * 60 * 24 * 7,
			updateAge: 60 * 60 * 24
		},
		account: {
			modelName: 'cuentas',
			fields: {
				userId: 'usuarioId',
				accountId: 'cuentaId',
				providerId: 'proveedor',
				accessTokenExpiresAt: 'accessTokenExpira',
				refreshTokenExpiresAt: 'refreshTokenExpira',
				createdAt: 'creado',
				updatedAt: 'actualizado'
			}
		},
		verification: {
			modelName: 'verificaciones',
			fields: {
				identifier: 'identificador',
				value: 'valor',
				expiresAt: 'expira',
				createdAt: 'creado',
				updatedAt: 'actualizado'
			}
		},
		socialProviders: {
			google: {
				clientId: env.GOOGLE_CLIENT_ID,
				clientSecret: env.GOOGLE_CLIENT_SECRET,
				prompt: 'select_account'
			}
		},
		databaseHooks: {
			user: {
				create: {
					before: async (user) => ({ data: { ...user, email: user.email.toLowerCase() } })
				}
			},
			session: {
				create: {
					before: async (sesion) => {
						const [usuario] = await db
							.select({ activo: usuarios.activo })
							.from(usuarios)
							.where(eq(usuarios.id, sesion.userId))
							.limit(1);
						if (!usuario?.activo) {
							throw new APIError('FORBIDDEN', { message: 'Tu cuenta está dada de baja.' });
						}
					}
				}
			}
		},
		advanced: {
			database: { generateId: () => crypto.randomUUID() },
			// Cloudflare manda la IP real del visitante en este header.
			ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] }
		},
		onAPIError: { errorURL: '/entrar' },
		// Va último: hace que las cookies que pone Better Auth en una acción de
		// formulario lleguen al navegador.
		plugins: [sveltekitCookies(getRequestEvent)]
	});
}

export type Auth = ReturnType<typeof crearAuth>;
