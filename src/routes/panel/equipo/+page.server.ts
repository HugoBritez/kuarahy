import { esCategoria, esRol, puedeDar, ROLES, type Alcance } from '#lib/permisos.js';
import { evento } from '#lib/server/auditoria.js';
import { asignaciones, invitaciones, usuarios, zonas } from '#lib/server/db/schema.js';
import { siguePendiente } from '#lib/server/invitaciones.js';
import { exigir } from '#lib/server/permisos.js';
import { hashToken, tokenNuevo } from '#lib/server/tokens.js';
import { fail } from '@sveltejs/kit';
import { and, asc, count, eq, isNull } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';

const DIAS_INVITACION = 7;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const load: PageServerLoad = async ({ locals }) => {
	exigir(locals, 'equipo.gestionar');
	const db = locals.db;
	const [personas, pendientes, listaZonas] = await Promise.all([
		db
			.select({
				usuarioId: usuarios.id,
				nombre: usuarios.nombre,
				email: usuarios.email,
				asignacionId: asignaciones.id,
				rol: asignaciones.rol,
				zonaK: asignaciones.zonaK,
				categoria: asignaciones.categoria
			})
			.from(usuarios)
			.leftJoin(asignaciones, eq(asignaciones.usuarioId, usuarios.id))
			.where(eq(usuarios.activo, true))
			.orderBy(asc(usuarios.nombre)),
		db
			.select({
				id: invitaciones.id,
				email: invitaciones.email,
				rol: invitaciones.rol,
				zonaK: invitaciones.zonaK,
				categoria: invitaciones.categoria,
				expira: invitaciones.expira
			})
			.from(invitaciones)
			.where(and(isNull(invitaciones.aceptada), isNull(invitaciones.revocada)))
			.orderBy(asc(invitaciones.email)),
		db.select({ k: zonas.k, nombre: zonas.nombre, grupo: zonas.grupo }).from(zonas).orderBy(asc(zonas.grupo), asc(zonas.nombre))
	]);

	// Una entrada por persona con todas sus asignaciones.
	const porPersona = new Map<
		string,
		{ id: string; nombre: string; email: string; asignaciones: { id: string; rol: string; zonaK: string | null; categoria: string | null }[] }
	>();
	for (const p of personas) {
		const item = porPersona.get(p.usuarioId) ?? { id: p.usuarioId, nombre: p.nombre, email: p.email, asignaciones: [] };
		if (p.asignacionId && p.rol) item.asignaciones.push({ id: p.asignacionId, rol: p.rol, zonaK: p.zonaK, categoria: p.categoria });
		porPersona.set(p.usuarioId, item);
	}

	const ahora = new Date().toISOString();
	return {
		personas: [...porPersona.values()],
		invitaciones: pendientes.map((i) => ({ ...i, vencida: i.expira <= ahora })),
		zonas: listaZonas
	};
};

/** Lee y valida rol, zona y categoría de un formulario. */
async function leerAlcance(locals: App.Locals, form: FormData) {
	const rol = String(form.get('rol') ?? '');
	if (!esRol(rol)) return { error: 'Elegí un rol.' } as const;
	const zonaK = String(form.get('zona') ?? '') || null;
	const categoria = String(form.get('categoria') ?? '') || null;
	if (ROLES[rol].global && (zonaK || categoria)) {
		return { error: `${ROLES[rol].etiqueta} vale para todas las zonas: dejá zona y categoría vacías.` } as const;
	}
	if (categoria && !esCategoria(categoria)) return { error: 'Esa categoría no existe.' } as const;
	if (zonaK) {
		const [z] = await locals.db.select({ k: zonas.k }).from(zonas).where(eq(zonas.k, zonaK)).limit(1);
		if (!z) return { error: 'Esa zona no existe.' } as const;
	}
	const alcance: Alcance = { zonaK, categoria };
	if (!puedeDar(locals.accesos, rol, alcance)) {
		return { error: 'No podés dar un rol con permisos que vos no tenés ahí.' } as const;
	}
	return { rol, alcance } as const;
}

export const actions: Actions = {
	invitar: async ({ locals, request, url }) => {
		const yo = exigir(locals, 'equipo.gestionar');
		const form = await request.formData();
		const email = String(form.get('email') ?? '').trim().toLowerCase();
		if (!EMAIL.test(email)) return fail(400, { accion: 'invitar', error: 'Revisá el email.' });
		const leido = await leerAlcance(locals, form);
		if ('error' in leido) return fail(400, { accion: 'invitar', error: leido.error });

		const db = locals.db;
		const token = tokenNuevo();
		const id = crypto.randomUUID();
		const expira = new Date(Date.now() + DIAS_INVITACION * 864e5).toISOString();
		// Invitar de nuevo al mismo email reemplaza la invitación pendiente.
		await db.batch([
			db
				.update(invitaciones)
				.set({ revocada: new Date().toISOString() })
				.where(and(eq(invitaciones.email, email), isNull(invitaciones.aceptada), isNull(invitaciones.revocada))),
			db.insert(invitaciones).values({
				id,
				email,
				rol: leido.rol,
				zonaK: leido.alcance.zonaK,
				categoria: leido.alcance.categoria,
				tokenHash: await hashToken(token),
				invitadoPor: yo.id,
				expira
			}),
			evento(db, locals, {
				objeto: 'invitacion',
				registroId: id,
				accion: 'invitacion.crear',
				datos: { email, rol: leido.rol, ...leido.alcance }
			})
		]);
		// El link completo se muestra una sola vez: en la base queda solo el hash.
		return { accion: 'invitar', link: `${url.origin}/invitacion/${token}`, email };
	},

	revocar: async ({ locals, request }) => {
		exigir(locals, 'equipo.gestionar');
		const id = String((await request.formData()).get('id') ?? '');
		const db = locals.db;
		const [hecha] = await db
			.update(invitaciones)
			.set({ revocada: new Date().toISOString() })
			.where(siguePendiente(id))
			.returning({ id: invitaciones.id, email: invitaciones.email });
		if (!hecha) return fail(404, { accion: 'revocar', error: 'Esa invitación ya no está pendiente.' });
		await evento(db, locals, { objeto: 'invitacion', registroId: id, accion: 'invitacion.revocar', datos: { email: hecha.email } });
		return { accion: 'revocar' };
	},

	quitar: async ({ locals, request }) => {
		exigir(locals, 'equipo.gestionar');
		const id = String((await request.formData()).get('id') ?? '');
		const db = locals.db;
		const [a] = await db.select().from(asignaciones).where(eq(asignaciones.id, id)).limit(1);
		if (!a) return fail(404, { accion: 'quitar', error: 'Ese permiso ya no existe.' });
		// Quitar es tan delicado como dar: solo quien podría haberlo dado.
		// (Un rol que ya no existe en el código no da permisos: cualquiera del equipo lo puede limpiar.)
		if (esRol(a.rol) && !puedeDar(locals.accesos, a.rol, { zonaK: a.zonaK, categoria: a.categoria })) {
			return fail(403, { accion: 'quitar', error: 'No podés quitar un rol con permisos que vos no tenés.' });
		}
		if (a.rol === 'administrador') {
			const [{ n }] = await db
				.select({ n: count() })
				.from(asignaciones)
				.innerJoin(usuarios, eq(usuarios.id, asignaciones.usuarioId))
				.where(and(eq(asignaciones.rol, 'administrador'), eq(usuarios.activo, true)));
			if (n <= 1) return fail(400, { accion: 'quitar', error: 'Tiene que quedar al menos un administrador.' });
		}
		await db.batch([
			db.delete(asignaciones).where(eq(asignaciones.id, id)),
			evento(db, locals, {
				objeto: 'asignacion',
				registroId: id,
				accion: 'asignacion.quitar',
				datos: { usuarioId: a.usuarioId, rol: a.rol, zonaK: a.zonaK, categoria: a.categoria }
			})
		]);
		return { accion: 'quitar' };
	}
};
