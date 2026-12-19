<script lang="ts">
	import { onMount } from 'svelte';
	import { replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import MisArchivos from './MisArchivos.svelte';
	import MisTareas from '#lib/features/tareas/components/MisTareas.svelte';
	import type { MiTarea } from '#lib/features/tareas/tareas-voluntario.server.js';
	import BotonGoogle from '#lib/features/acceso/components/BotonGoogle.svelte';
	import { Dialog, Button, toast } from '#lib/ui/index.js';
	import { Users, Truck, FolderClosed, ClipboardList, MapPin, HandHeart, UserRound, CalendarDays, ChevronRight } from '@lucide/svelte';
	import { CATEGORIAS, esCategoria } from '#lib/features/permisos/permisos.js';
	import { DISPONIBILIDADES, recordarInscripcion, tieneInscripcionLocal, type MiPerfil } from '../voluntarios';

	let { open = $bindable(false), equipos, ahora, inscribir, vehiculo }: {
		open: boolean;
		equipos: () => void;
		ahora: () => void;
		inscribir: () => void;
		vehiculo: (zonaK: string) => void;
	} = $props();

	let perfil = $state<MiPerfil | null>(null);
	let reconocido = $state(false);
	let vista = $state<'menu' | 'perfil' | 'archivos' | 'horario' | 'tareas'>('menu');
	let misTareas = $state<MiTarea[] | null>(null);
	const tareasPorResponder = $derived(misTareas?.filter((t) => t.estado === 'asignada').length ?? 0);
	const tareasActivas = $derived(misTareas?.filter((t) => t.estado !== 'terminada').length ?? 0);
	let disponibilidad = $state('');
	let ocupado = $state(false);
	let error = $state('');
	let cuenta = $state<string | null>(null);
	let nombreCuenta = $state('');
	let vinculada = $state(false);
	let equipo = $state(false);
	let baja = $state(false);
	let consultando = $state(false);
	let retorno: string | null = null;

	onMount(() => {
		const url = new URL(page.url.href);
		retorno = url.searchParams.get('ayudar');
		if (!retorno) return;
		url.searchParams.delete('ayudar');
		url.searchParams.delete('error');
		url.searchParams.delete('error_description');
		replaceState(url, page.state);
		open = true;
	});

	const api = '/api/voluntariado';

	function actualizarPerfil(datos: MiPerfil | null) {
		perfil = datos;
		disponibilidad = datos?.disponibilidad ?? '';
		reconocido = !!datos;
		recordarInscripcion(!!datos);
		if (!datos) vista = 'menu';
		if (datos) void contarTareas();
		else misTareas = null;
	}

	// Trae las tareas en segundo plano para mostrar cuántas esperan respuesta.
	async function contarTareas() {
		try {
			const res = await fetch(api + '/tareas', { cache: 'no-store' });
			if (res.ok) misTareas = (await res.json()).tareas;
		} catch {
			// Sin conexión: la lista se vuelve a pedir al abrir Mis tareas.
		}
	}

	function sesionVencida() {
		actualizarPerfil(null);
		error = 'Tu sesión venció. Volvé a entrar desde Ayudar.';
	}

	$effect(() => {
		perfil = null;
		misTareas = null;
		if (!open) return;
		vista = 'menu';
		error = retorno === 'error' ? 'No se completó el acceso con Google. Podés seguir sin cuenta.'
			: retorno === 'sin-rol' ? 'Para entrar al panel necesitás un rol de coordinación.' : '';
		const pageGoogle = retorno === 'google';
		retorno = null;
		cuenta = null;
		vinculada = baja = equipo = false;
		consultando = true;
		reconocido = tieneInscripcionLocal();
		const controller = new AbortController();
		consultar(controller.signal, pageGoogle);
		return () => controller.abort();
	});

	async function consultar(signal: AbortSignal, volverAlPerfil: boolean) {
		try {
			const res = await fetch(api + '?estado', { cache: 'no-store', signal });
			if (!res.ok) throw new Error();
			const estado = await res.json();
			if (signal.aborted) return;
			cuenta = estado.cuenta;
			nombreCuenta = estado.nombreCuenta ?? '';
			vinculada = estado.vinculada;
			equipo = estado.equipo;
			baja = estado.baja;
			const datos = estado.perfil;
			if (!datos && reconocido && !cuenta && !error) error = 'La sesión de este dispositivo venció o se cerró.';
			actualizarPerfil(datos);
			if (volverAlPerfil && cuenta) vista = 'perfil';
		} catch {
			if (!signal.aborted) error = 'No pudimos consultar tu inscripción. Revisá tu conexión y volvé a abrir Ayudar.';
		} finally {
			if (!signal.aborted) consultando = false;
		}
	}

	async function guardar(accion: 'disponibilidad' | 'salir' | 'vincular') {
		if (ocupado || (!perfil && accion !== 'salir')) return;
		if (accion === 'salir' && !cuenta && !confirm('Si cerrás sesión, perderás el acceso a tu inscripción en este dispositivo. ¿Querés continuar?')) return;
		ocupado = true;
		error = '';
		try {
			const body = new FormData();
			body.set('accion', accion);
			if (accion === 'disponibilidad') body.set('disponibilidad', disponibilidad);
			const res = await fetch(api, { method: 'POST', body });
			if (res.status === 401) {
				actualizarPerfil(null);
				error = 'Tu sesión venció.';
				return;
			}
			if (!res.ok) throw new Error();
			if (accion === 'vincular') {
				vinculada = true;
				toast.success('Inscripción vinculada a Google.');
				return;
			}
			if (accion === 'salir') actualizarPerfil(null);
			else toast.success('Disponibilidad actualizada.');
			open = false;
		} catch {
			error = 'No pudimos guardar el cambio. Volvé a intentar.';
		} finally {
			ocupado = false;
		}
	}
</script>

<Dialog bind:open title={vista === 'menu' ? '¿Cómo querés ayudar?' : vista === 'archivos' ? 'Mis archivos' : vista === 'tareas' ? 'Mis tareas' : vista === 'perfil' ? 'Mi perfil' : 'Actualizar disponibilidad'} size="md">
	{#if vista === 'menu'}
		<div class="divide-y divide-border">
			<button class="fila" onclick={() => { open = false; ahora(); }}>
				<MapPin /><span><strong>Ayudar ahora</strong><small>Ver dónde hace falta gente.</small></span><ChevronRight />
			</button>
			<button class="fila" onclick={() => { open = false; equipos(); }}>
				<Users /><span><strong>Buscar un equipo</strong><small>Elegí tu ciudad y cómo querés ayudar.</small></span><ChevronRight />
			</button>
			{#if reconocido || cuenta}
				<button class="fila" disabled={!perfil && !cuenta} onclick={() => vista = 'perfil'}>
					<UserRound /><span><strong>Mi perfil</strong><small>{perfil?.nombre || nombreCuenta || 'Mis datos'}</small>{#if tareasPorResponder}<em class="pendiente">{tareasPorResponder === 1 ? '1 tarea para responder' : tareasPorResponder + ' tareas para responder'}</em>{/if}</span><ChevronRight />
				</button>
			{/if}
			{#if reconocido}
				<button class="fila" disabled={!perfil} onclick={() => vista = 'horario'}>
					<CalendarDays /><span><strong>Actualizar disponibilidad</strong><small>{perfil?.disponibilidad || 'Elegir cuándo puedo ayudar.'}</small></span><ChevronRight />
				</button>
			{:else if baja}
				<p class="py-3 text-sm">Tu inscripción está dada de baja. Consultá con coordinación.</p>
			{:else}
				<button class="fila" disabled={consultando} onclick={() => { open = false; inscribir(); }}>
					<HandHeart /><span><strong>Anotarme como voluntario</strong><small>Que me contacten cuando necesiten ayuda.</small></span><ChevronRight />
				</button>
			{/if}
		</div>
		{#if !consultando && !reconocido && !cuenta}
			{@render google()}
		{/if}
	{:else if vista === 'archivos' && cuenta}
		<MisArchivos />
	{:else if vista === 'tareas' && perfil}
		<MisTareas bind:tareas={misTareas} onVencida={sesionVencida} />
	{:else if vista === 'perfil'}
		<div class="grid gap-3">
			<div class="flex min-w-0 items-center gap-3">
				<span class="grid size-12 shrink-0 place-items-center rounded-full bg-[#e7edf8] text-lg font-semibold text-[#4c6393]">{(perfil?.nombre || nombreCuenta).slice(0, 1).toUpperCase()}</span>
				<div class="min-w-0 break-words">
					<strong class="text-lg">{perfil?.nombre || nombreCuenta}</strong>
					{#if cuenta}<p class="break-all text-sm text-muted">{cuenta}</p>{/if}
				</div>
			</div>
			{#if perfil}
				<dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 border-y border-border py-3 text-sm">
					<dt class="text-muted">Celular</dt><dd>{perfil.telefono}</dd>
					<dt class="text-muted">Zona</dt><dd>{perfil.zona}</dd>
					{#if perfil.grupo}<dt class="text-muted">Equipo</dt><dd>{perfil.grupo} · {perfil.estado === 'activo' ? 'Confirmado' : 'Por confirmar'}</dd>{/if}
					<dt class="text-muted">Tareas</dt><dd>{perfil.categorias.map(c => esCategoria(c) ? CATEGORIAS[c] : c).join(' · ')}</dd>
					{#if perfil.tieneVehiculo}<dt class="text-muted">Vehículo</dt><dd>{perfil.radioKm ? 'Radio de ' + perfil.radioKm + ' km' : 'Disponible'}</dd>{/if}
				</dl>
				<button class="fila" onclick={() => vista = 'tareas'}>
					<ClipboardList /><span><strong>Mis tareas</strong><small>{misTareas === null ? 'Lo que coordinación te pidió' : tareasActivas ? (tareasActivas === 1 ? '1 tarea activa' : tareasActivas + ' tareas activas') : 'No tenés tareas por ahora'}</small>{#if tareasPorResponder}<em class="pendiente">{tareasPorResponder === 1 ? '1 para responder' : tareasPorResponder + ' para responder'}</em>{/if}</span><ChevronRight />
				</button>
				<button class="fila" onclick={() => { open = false; equipos(); }}>
					<Users/><span><strong>{perfil.grupo ? 'Gestionar mi equipo' : 'Buscar un equipo'}</strong><small>{perfil.grupo ? 'Ver mi inscripción, cambiar o salir.' : 'Ver convocatorias de mi ciudad.'}</small></span><ChevronRight/>
				</button>
				<button class="fila" onclick={() => vista = 'horario'}>
					<CalendarDays /><span><strong>Disponibilidad</strong><small>{perfil.disponibilidad || 'Elegí cuándo podés ayudar'}</small></span><ChevronRight />
				</button>
				<button class="fila border-t border-border" onclick={() => {
					if (!perfil) return;
					open = false;
					vehiculo(perfil.zonaK);
				}}>
					<Truck/><span><strong>{perfil.tieneVehiculo ? 'Actualizar vehículo' : 'Ofrecer vehículo'}</strong><small>Conductor, chapa y radio de asistencia</small></span><ChevronRight/>
				</button>
			{:else if baja}
				<p class="text-sm">Tu inscripción está dada de baja. Consultá con coordinación.</p>
			{:else}
				<Button fullWidth class="bg-[#4c6393] text-white hover:bg-[#3f5582]" onclick={() => { open = false; inscribir(); }}>Anotarme como voluntario</Button>
			{/if}
			{#if cuenta}
				<button class="fila border-t border-border" onclick={() => vista = 'archivos'}>
					<FolderClosed /><span><strong>Mis archivos</strong><small>Documentos e imágenes privados</small></span><ChevronRight />
				</button>
			{/if}
			{#if !cuenta}
				{@render google()}
				<Button variant="ghost" fullWidth disabled={ocupado} onclick={() => guardar('salir')}>Cerrar sesión en este dispositivo</Button>
			{/if}
		</div>
	{:else if perfil}
		<div class="grid gap-4">
			<fieldset class="grid gap-1">
				<legend class="mb-2 font-medium">¿Cuándo podés ayudar?</legend>
				{#each DISPONIBILIDADES as opcion}
					<label class="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 text-sm has-checked:bg-[#e7edf8]">
						<input type="radio" bind:group={disponibilidad} value={opcion} class="size-4 accent-[#4c6393]" />
						{opcion}
					</label>
				{/each}
			</fieldset>
			<Button fullWidth size="lg" class="bg-[#4c6393] text-white hover:bg-[#3f5582]" disabled={!disponibilidad || disponibilidad === perfil.disponibilidad || ocupado} onclick={() => guardar('disponibilidad')}>Guardar disponibilidad</Button>
		</div>
	{/if}
	{#if cuenta && vista === 'perfil'}
		<div class="mt-3 grid gap-1 border-t border-border pt-3 text-center text-sm">
			{#if perfil && !vinculada}
				<p class="break-words">Inscripción de {perfil.nombre}</p>
				<Button fullWidth variant="secondary" disabled={ocupado} onclick={() => guardar('vincular')}>Vincular mi inscripción</Button>
			{/if}
			<Button variant="ghost" fullWidth disabled={ocupado} onclick={() => guardar('salir')}>{equipo ? 'Cerrar sesión de Kuarahy y del panel' : 'Cerrar sesión'}</Button>
		</div>
	{/if}
	{#if error}<p class="mt-3 text-sm text-danger" role="alert">{error}</p>{/if}
	<Button variant="ghost" fullWidth class="mt-2" disabled={ocupado} onclick={() => {
		if (vista === 'menu') open = false;
		else {
			vista = vista === 'archivos' || vista === 'tareas' ? 'perfil' : 'menu';
			disponibilidad = perfil?.disponibilidad ?? '';
			error = '';
		}
	}}>
		{vista === 'menu' ? 'Cancelar' : 'Volver'}
	</Button>
</Dialog>

{#snippet google()}
	<form method="POST" action="/?/googleVoluntario" class="mt-3 grid gap-2">
		<BotonGoogle texto="Continuar con Google" />
		<p class="text-center text-xs text-muted">Opcional · Accedé a tu inscripción desde otro celular.</p>
	</form>
{/snippet}

<style>
	.fila:disabled { opacity: .6; cursor: default; }
	.fila { display: flex; align-items: center; gap: 12px; width: 100%; text-align: left; padding: 18px 2px; cursor: pointer; }
	.fila:hover { background: var(--surface-secondary); }
	.fila span { flex: 1; }
	.fila strong { font-size: 15px; font-weight: 650; }
	.pendiente { display: inline-block; margin-top: 6px; font-style: normal; font-size: 12px; font-weight: 650; color: #fff; background: #ae352e; border-radius: 999px; padding: 3px 10px; }
	.fila small { display: block; margin-top: 3px; font-size: 13px; line-height: 1.4; color: var(--muted); }
	.fila :global(svg) { width: 19px; height: 19px; color: #4c6393; flex: none; }
	.fila :global(svg:first-child) { width: 42px; height: 42px; padding: 10px; background: #e7edf8; border-radius: 14px; }
</style>
