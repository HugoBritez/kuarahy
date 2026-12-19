import { condicionAlcance } from '#lib/shared/server/alcance.server.js';
import { HORARIOS } from '#lib/features/voluntarios/voluntarios.js';
import { puede, esRol, ROLES, esCategoria, CATEGORIAS } from '#lib/features/permisos/permisos.js';
import { exigirSesion, exigir, resolverAccesos } from '#lib/features/permisos/permisos.server.js';
import { asignaciones, usuarios, voluntarios, gruposWhatsapp, lugares, tiposTarea, zonas } from '#lib/server/db/schema.js';
import { tareaACategoria } from '#lib/shared/coordenadas.js';
import { evento } from '#lib/shared/server/auditoria.server.js';
import { error, fail } from '@sveltejs/kit';
import { and, asc, desc, eq, ne, isNotNull } from 'drizzle-orm';
import { invalidarCachePublico } from './emergencia.server';

function puedeVerLugarEnPanel(locals: App.Locals, zonaK: string | null, tipoK: string): boolean {
	const cat = tareaACategoria(tipoK);
	return locals.accesos.some((a) => {
		const tienePerm =
			a.permisos.includes('lugares.editar') || a.permisos.includes('lugares.ver_contactos');
		if (!tienePerm) return false;
		const zonaOk = a.zonaK === null || (zonaK !== null && a.zonaK === zonaK);
		const catOk = a.categoria === null || (cat !== null && a.categoria === cat);
		return zonaOk && catOk;
	});
}

function puedeEditarLugarEnPanel(locals: App.Locals, zonaK: string | null, tipoK: string): boolean {
	const cat = tareaACategoria(tipoK);
	return locals.accesos.some((a) => {
		if (!a.permisos.includes('lugares.editar')) return false;
		const zonaOk = a.zonaK === null || (zonaK !== null && a.zonaK === zonaK);
		const catOk = a.categoria === null || (cat !== null && a.categoria === cat);
		return zonaOk && catOk;
	});
}

function puedeVerContactoLugar(locals: App.Locals, zonaK: string | null, tipoK: string): boolean {
	const cat = tareaACategoria(tipoK);
	return locals.accesos.some((a) => {
		if (!a.permisos.includes('lugares.ver_contactos')) return false;
		const zonaOk = a.zonaK === null || (zonaK !== null && a.zonaK === zonaK);
		const catOk = a.categoria === null || (cat !== null && a.categoria === cat);
		return zonaOk && catOk;
	});
}

export async function cargarLugaresPanel(locals: App.Locals, url: URL) {
	exigirSesion(locals);
	const tieneAlguno =
		puede(locals.accesos, 'lugares.editar') ||
		puede(locals.accesos, 'lugares.ver_contactos') ||
		puede(locals.accesos, 'grupos.editar');

	if (!tieneAlguno) {
		error(403, 'Tu rol no tiene acceso a lugares ni canales.');
	}

	const db = locals.db;
	const filtroZona = url.searchParams.get('zona') ?? '';
	const soloSinVerificar = url.searchParams.get('pendientes') === '1';

	const [filasLugares, todasZonas, tareas, filasGrupos, personas, roles] = await Promise.all([
		db.select().from(lugares).orderBy(asc(lugares.verificado), desc(lugares.actualizado)),
		db
			.select({ k: zonas.k, nombre: zonas.nombre, grupo: zonas.grupo })
			.from(zonas)
			.orderBy(asc(zonas.grupo), asc(zonas.nombre)),
		db.select().from(tiposTarea),
		puede(locals.accesos, 'grupos.editar')
			? db.select().from(gruposWhatsapp).orderBy(asc(gruposWhatsapp.nombre))
			: Promise.resolve([]),
		puede(locals.accesos, 'grupos.editar') ? db.select({
			id: voluntarios.id, nombre: voluntarios.nombre, estado: voluntarios.estado,
			grupoId: voluntarios.grupoId, zonaK: voluntarios.zonaK, categoria: voluntarios.categoria,
			disponibilidad: voluntarios.disponibilidad
		}).from(voluntarios).where(and(isNotNull(voluntarios.grupoId), ne(voluntarios.estado, 'baja'),
			condicionAlcance(locals.accesos, 'voluntarios.ver', voluntarios.zonaK, voluntarios.categoria),
			condicionAlcance(locals.accesos, 'grupos.editar', voluntarios.zonaK, voluntarios.categoria)
		)).orderBy(asc(voluntarios.nombre)) : [],
		puede(locals.accesos, 'grupos.editar') ? db.select({
			id: usuarios.id, nombre: usuarios.nombre, rol: asignaciones.rol,
			zonaK: asignaciones.zonaK, categoria: asignaciones.categoria
		}).from(usuarios).innerJoin(asignaciones, eq(asignaciones.usuarioId, usuarios.id))
			.where(eq(usuarios.activo, true)).orderBy(asc(usuarios.nombre)) : []
	]);

	let leyoContactos = 0;
	const lugaresVisibles = filasLugares
		.filter((l) => {
			if (!puedeVerLugarEnPanel(locals, l.zonaK, l.tipoK)) return false;
			if (filtroZona && l.zonaK !== filtroZona) return false;
			if (soloSinVerificar && (l.verificado || l.oculto)) return false;
			return true;
		})
		.map((l) => {
			const verContacto = puedeVerContactoLugar(locals, l.zonaK, l.tipoK);
			if (verContacto && l.contacto) leyoContactos += 1;
			return {
				id: l.id,
				nombre: l.nombre,
				tipoK: l.tipoK,
				estado: l.estado,
				zonaK: l.zonaK,
				direccion: l.direccion,
				queNecesitan: l.queNecesitan,
				horario: l.horario,
				quienes: l.quienes,
				fuente: l.fuente,
				verificado: l.verificado,
				oculto: l.oculto,
				actualizado: l.actualizado,
				contacto: verContacto ? l.contacto : null,
				puedeContacto: verContacto,
				puedeEditar: puedeEditarLugarEnPanel(locals, l.zonaK, l.tipoK)
			};
		});

	if (leyoContactos > 0) {
		await evento(db, locals, {
			objeto: 'lugar',
			accion: 'lugar.ver_contactos',
			datos: { cantidad: leyoContactos, filtroZona: filtroZona || null }
		});
	}

	const zonasEnAlcance = todasZonas.filter((z) =>
		locals.accesos.some(
			(a) =>
				(a.permisos.includes('lugares.editar') || a.permisos.includes('lugares.ver_contactos')) &&
				(a.zonaK === null || a.zonaK === z.k)
		)
	);

	const responsables = roles.filter(r => esRol(r.rol) && ROLES[r.rol].permisos.includes('grupos.editar') &&
		locals.accesos.some(a => a.permisos.includes('grupos.editar') &&
			(!a.zonaK || !r.zonaK || a.zonaK === r.zonaK) &&
			(!a.categoria || !r.categoria || a.categoria === r.categoria))
	).map(({ id, nombre, zonaK, categoria }) => ({ id, nombre, zonaK, categoria }));
	const integrantes = new Map<string, typeof personas>();
	for (const p of personas) {
		if (!p.grupoId) continue;
		const lista = integrantes.get(p.grupoId) ?? [];
		lista.push(p);
		integrantes.set(p.grupoId, lista);
	}
	return {
		responsables,
		lugares: lugaresVisibles,
		zonasDisponibles: zonasEnAlcance,
		tiposTarea: Object.fromEntries(tareas.map((t) => [t.k, t.nombre])),
		grupos: filasGrupos.filter(g => puedeGestionarGrupo(locals, g)).map(g => {
			const miembros = (integrantes.get(g.id) ?? []).map(p => ({
				id: p.id, nombre: p.nombre, estado: p.estado, disponibilidad: p.disponibilidad,
				disponible: p.estado === 'activo' && HORARIOS.some(h => h === p.disponibilidad),
				puedeConfirmar: puede(locals.accesos, 'voluntarios.editar', { zonaK: p.zonaK, categoria: esCategoria(p.categoria) ? p.categoria : null })
					&& g.zonaK === p.zonaK && g.categoria === p.categoria
			}));
			const activos = miembros.filter(m => m.estado === 'activo');
			const referente = responsables.find(r => r.id === g.responsableId &&
				(!r.zonaK || r.zonaK === g.zonaK) && (!r.categoria || r.categoria === g.categoria));
			return { ...g, responsable: referente?.nombre ?? null, miembros, activos: activos.length,
				disponibles: activos.filter(m => m.disponible).length, pendientes: miembros.length - activos.length };
		}),
		zonasGrupos: todasZonas.map(z => ({
			...z, areas: Object.keys(CATEGORIAS).filter(categoria => esCategoria(categoria) &&
				puede(locals.accesos, 'grupos.editar', { zonaK: z.k, categoria }))
		})).filter(z => z.areas.length),
		puedeGrupos: puede(locals.accesos, 'grupos.editar'),
		filtros: {
			zona: filtroZona,
			pendientes: soloSinVerificar
		}
	};
}

export type DatosLugaresPanel = Awaited<ReturnType<typeof cargarLugaresPanel>>;

export async function moderarLugarPanel(locals: App.Locals, form: FormData, origen: string) {
	exigirSesion(locals);
	const id = String(form.get('id') ?? '').trim();
	const operacion = String(form.get('operacion') ?? '').trim();

	const db = locals.db;
	const [actual] = await db.select().from(lugares).where(eq(lugares.id, id)).limit(1);
	if (!actual) return fail(404, { error: 'Lugar no encontrado.' });

	if (!puedeEditarLugarEnPanel(locals, actual.zonaK, actual.tipoK)) {
		return fail(403, { error: 'No tenés permiso para editar lugares en esta zona o categoría.' });
	}

	const cambios: Partial<{
		verificado: boolean;
		estado: 'activo' | 'cerrado';
		oculto: boolean;
		actualizado: string;
	}> = {
		actualizado: new Date().toISOString()
	};

	if (operacion === 'verificar') cambios.verificado = !actual.verificado;
	else if (operacion === 'estado')
		cambios.estado = actual.estado === 'activo' ? 'cerrado' : 'activo';
	else if (operacion === 'ocultar') cambios.oculto = !actual.oculto;
	else return fail(400, { error: 'Operación desconocida.' });

	await db.batch([
		db.update(lugares).set(cambios).where(eq(lugares.id, id)),
		evento(db, locals, {
			objeto: 'lugar',
			registroId: id,
			accion: `lugar.${operacion}`,
			datos: cambios
		})
	]);

	await invalidarCachePublico(origen);
	return { ok: true };
}

function puedeGestionarGrupo(locals: App.Locals, g: { zonaK: string | null; categoria: string | null }) {
	return puede(locals.accesos, 'grupos.editar', {
		zonaK: g.zonaK, categoria: esCategoria(g.categoria) ? g.categoria : null
	});
}

export async function guardarGrupo(locals: App.Locals, form: FormData, origen: string) {
	exigirSesion(locals);
	const db = locals.db;
	const campo = (k: string) => String(form.get(k) ?? '').trim();
	const id = campo('id') || crypto.randomUUID();
	const [antes] = await db.select().from(gruposWhatsapp).where(eq(gruposWhatsapp.id, id));
	if (campo('id') && (!antes || !puedeGestionarGrupo(locals, antes))) return fail(403, { error: 'No podés editar este equipo.' });
	const zonaK = campo('zonaK');
	const categoria = campo('categoria');
	const nombre = campo('nombre');
	const descripcion = campo('descripcion');
	const link = campo('link');
	if (!esCategoria(categoria) || !zonaK) return fail(400, { error: 'Elegí una ciudad y un área.' });
	if (!puedeGestionarGrupo(locals, { zonaK, categoria })) return fail(403, { error: 'No podés gestionar esta ciudad o área.' });
	if (antes && ((antes.zonaK && antes.zonaK !== zonaK) || (antes.categoria && antes.categoria !== categoria)))
		return fail(400, { error: 'Para otra ciudad o área, creá otro equipo.' });
	if (!await db.select().from(zonas).where(eq(zonas.k, zonaK)).get()) return fail(400, { error: 'Revisá la ciudad.' });
	if (nombre.length < 3 || nombre.length > 90 || descripcion.length > 220 || /https?:|chat\.whatsapp|wa\.me/i.test(nombre + ' ' + descripcion))
		return fail(400, { error: 'Revisá el nombre y la descripción. No incluyas enlaces en datos públicos.' });
	if (link && !/^https:\/\/chat\.whatsapp\.com\/[a-zA-Z0-9_-]+(?:\?[^\s]*)?$/.test(link))
		return fail(400, { error: 'Pegá el enlace de invitación que empieza con https://chat.whatsapp.com/' });
	const responsableId = campo('responsableId') || null;
	if (responsableId && !puede(await resolverAccesos(db, responsableId), 'grupos.editar', { zonaK, categoria }))
		return fail(400, { error: 'Elegí una persona que coordine esta ciudad y área.' });
	const valores = { responsableId, nombre, descripcion, link, zonaK, categoria, oculto: !form.has('visible') };
	await db.batch([
		antes ? db.update(gruposWhatsapp).set(valores).where(eq(gruposWhatsapp.id, id))
			: db.insert(gruposWhatsapp).values({ id, ...valores }),
		evento(db, locals, { objeto: 'grupo', registroId: id, accion: antes ? 'grupo.editar' : 'grupo.crear',
			datos: { responsableId, zonaK, categoria, oculto: valores.oculto, conEnlace: !!link } })
	]);
	await invalidarCachePublico(origen);
	return { ok: true };
}

export async function confirmarIntegrante(locals: App.Locals, form: FormData) {
	exigir(locals, 'grupos.editar');
	const id = String(form.get('id') ?? '');
	const grupoId = String(form.get('grupoId') ?? '');
	const db = locals.db;
	const [g] = await db.select().from(gruposWhatsapp).where(eq(gruposWhatsapp.id, grupoId));
	if (!g?.zonaK || !esCategoria(g.categoria)) return fail(400, { error: 'Completá la ciudad y el área del equipo.' });
	const alcance = { zonaK: g.zonaK, categoria: g.categoria };
	exigir(locals, 'grupos.editar', alcance);
	exigir(locals, 'voluntarios.editar', alcance);
	const [fila] = await db.update(voluntarios).set({ estado: 'activo', actualizado: new Date().toISOString() })
		.where(and(eq(voluntarios.id, id), eq(voluntarios.grupoId, grupoId),
			eq(voluntarios.zonaK, g.zonaK), eq(voluntarios.categoria, g.categoria),
			ne(voluntarios.estado, 'baja'), ne(voluntarios.estado, 'activo')))
		.returning({ id: voluntarios.id });
	if (!fila) return fail(409, { error: 'La inscripción cambió. Volvé a abrir el equipo.' });
	await evento(db, locals, { objeto: 'voluntario', registroId: id, accion: 'voluntario.confirmar', datos: { grupoId } });
	return { ok: true };
}
