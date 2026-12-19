<script lang="ts">
	import { Dialog, Button, toast } from '#lib/ui/index.js';
	import { MapPin, HandHeart, UserRound, CalendarDays, ChevronRight } from '@lucide/svelte';
	import { CATEGORIAS, esCategoria } from '#lib/features/permisos/permisos.js';
	import { DISPONIBILIDADES, recordarInscripcion, tieneInscripcionLocal, type MiPerfil } from '../voluntarios';

	let { open = $bindable(false), ahora, inscribir }: {
		open: boolean;
		ahora: () => void;
		inscribir: () => void;
	} = $props();

	let perfil = $state<MiPerfil | null>(null);
	let reconocido = $state(false);
	let vista = $state<'menu' | 'perfil' | 'horario'>('menu');
	let disponibilidad = $state('');
	let ocupado = $state(false);
	let error = $state('');
	const api = '/api/voluntariado';

	function actualizarPerfil(datos: MiPerfil | null) {
		perfil = datos;
		disponibilidad = datos?.disponibilidad ?? '';
		reconocido = !!datos;
		recordarInscripcion(!!datos);
		if (!datos) vista = 'menu';
	}

	$effect(() => {
		perfil = null;
		if (!open) return;
		vista = 'menu';
		error = '';
		reconocido = tieneInscripcionLocal();
		const controller = new AbortController();
		consultar(controller.signal);
		return () => controller.abort();
	});

	async function consultar(signal: AbortSignal) {
		try {
			const res = await fetch(api, { cache: 'no-store', signal });
			if (!res.ok) throw new Error();
			const datos: MiPerfil | null = await res.json();
			if (signal.aborted) return;
			if (!datos && reconocido) error = 'La sesión de este dispositivo venció o se cerró.';
			actualizarPerfil(datos);
		} catch {
			if (!signal.aborted) error = 'No pudimos consultar tu inscripción. Revisá tu conexión y volvé a abrir Ayudar.';
		}
	}

	async function guardar(accion: 'disponibilidad' | 'salir') {
		if (ocupado || !perfil) return;
		if (accion === 'salir' && !confirm('Si cerrás sesión, perderás el acceso a tu inscripción en este dispositivo. ¿Querés continuar?')) return;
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

<Dialog bind:open title={vista === 'menu' ? '¿Cómo querés ayudar?' : vista === 'perfil' ? 'Mi voluntariado' : 'Actualizar disponibilidad'} size="md">
	{#if vista === 'menu'}
		<div class="divide-y divide-border">
			<button class="fila" onclick={() => { open = false; ahora(); }}>
				<MapPin /><span><strong>Ayudar ahora</strong><small>Ver dónde hace falta gente.</small></span><ChevronRight />
			</button>
			{#if reconocido}
				<button class="fila" disabled={!perfil} onclick={() => vista = 'perfil'}>
					<UserRound /><span><strong>Mi voluntariado</strong><small>Ver mi zona y mis tareas.</small></span><ChevronRight />
				</button>
				<button class="fila" disabled={!perfil} onclick={() => vista = 'horario'}>
					<CalendarDays /><span><strong>Actualizar disponibilidad</strong><small>{perfil?.disponibilidad || 'Elegir cuándo puedo ayudar.'}</small></span><ChevronRight />
				</button>
			{:else}
				<button class="fila" onclick={() => { open = false; inscribir(); }}>
					<HandHeart /><span><strong>Anotarme como voluntario</strong><small>Que me contacten cuando necesiten ayuda.</small></span><ChevronRight />
				</button>
			{/if}
		</div>
	{:else if perfil && vista === 'perfil'}
		<div class="grid gap-3">
			<strong>{perfil.nombre} · {perfil.zona}</strong>
			<p class="text-sm text-muted">{perfil.categorias.map(c => esCategoria(c) ? CATEGORIAS[c] : c).join(' · ')}</p>
			<p>Disponibilidad actual · {perfil.disponibilidad || 'Sin definir'}</p>
			<Button fullWidth class="bg-[#4c6393] text-white hover:bg-[#3f5582]" disabled={ocupado} onclick={() => vista = 'horario'}>Actualizar disponibilidad</Button>
			<Button variant="ghost" fullWidth disabled={ocupado} onclick={() => guardar('salir')}>Cerrar sesión en este dispositivo</Button>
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
	{#if error}<p class="mt-3 text-sm text-danger" role="alert">{error}</p>{/if}
	<Button variant="ghost" fullWidth class="mt-2" disabled={ocupado} onclick={() => {
		if (vista === 'menu') open = false;
		else {
			vista = 'menu';
			disponibilidad = perfil?.disponibilidad ?? '';
			error = '';
		}
	}}>
		{vista === 'menu' ? 'Cancelar' : 'Volver'}
	</Button>
</Dialog>

<style>
	.fila:disabled { opacity: .6; cursor: default; }
	.fila { display: flex; align-items: center; gap: 12px; width: 100%; text-align: left; padding: 18px 2px; cursor: pointer; }
	.fila:hover { background: var(--surface-secondary); }
	.fila span { flex: 1; }
	.fila strong { font-size: 15px; font-weight: 650; }
	.fila small { display: block; margin-top: 3px; font-size: 13px; line-height: 1.4; color: var(--muted); }
	.fila :global(svg) { width: 19px; height: 19px; color: #4c6393; flex: none; }
	.fila :global(svg:first-child) { width: 42px; height: 42px; padding: 10px; background: #e7edf8; border-radius: 14px; }
</style>
