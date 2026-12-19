import { puede } from '#lib/features/permisos/permisos.js';
import { exigirSesion } from '#lib/features/permisos/permisos.server.js';
import { gruposWhatsapp, lugares, tiposTarea, zonas } from '#lib/server/db/schema.js';
import { tareaACategoria } from '#lib/shared/coordenadas.js';
import { evento } from '#lib/shared/server/auditoria.server.js';
import { error, fail } from '@sveltejs/kit';
import { asc, desc, eq } from 'drizzle-orm';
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

	const [filasLugares, todasZonas, tareas, filasGrupos] = await Promise.all([
		db.select().from(lugares).orderBy(asc(lugares.verificado), desc(lugares.actualizado)),
		db
			.select({ k: zonas.k, nombre: zonas.nombre, grupo: zonas.grupo })
			.from(zonas)
			.orderBy(asc(zonas.grupo), asc(zonas.nombre)),
		db.select().from(tiposTarea),
		puede(locals.accesos, 'grupos.editar')
			? db.select().from(gruposWhatsapp).orderBy(asc(gruposWhatsapp.nombre))
			: Promise.resolve([])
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

	return {
		lugares: lugaresVisibles,
		zonasDisponibles: zonasEnAlcance,
		tiposTarea: Object.fromEntries(tareas.map((t) => [t.k, t.nombre])),
		grupos: filasGrupos,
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
