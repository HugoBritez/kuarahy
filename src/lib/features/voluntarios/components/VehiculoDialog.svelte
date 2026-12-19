<script lang="ts">
	import MapaEmergencia from '#lib/features/emergencia/components/MapaEmergencia.svelte';
	import type { DatosPublicosEmergencia } from '#lib/features/emergencia/emergencia.server.js';
	import { leerConductor, leerTransporte, hoyEnParaguay } from '../transporte.js';
	import { tick } from 'svelte';
	import { Button, Dialog, Field, Input, toast } from '#lib/ui/index.js';
	import { ArrowLeft, ArrowRight } from '@lucide/svelte';

	let { open = $bindable(false), zonas, barrios, zonaK }: {
		open: boolean;
		zonas: DatosPublicosEmergencia['zonas'];
		barrios: DatosPublicosEmergencia['barrios'];
		zonaK: string;
	} = $props();
	let paso = $state(0);
	let enviando = $state(false);
	let errorForm = $state('');
	let formulario: HTMLFormElement;

	const idForm = $props.id();
	let conductor = $state('');
	let licencia = $state('');
	let vencimiento = $state('');
	let chapa = $state('');
	let declarada = $state(false);
	let radio = $state<number>();
	let desdePunto = $state(false);
	let punto = $state<{ lat: number; lng: number } | null>(null);
	const zona = $derived(zonas.find(z => z.k === zonaK));
	const sinCentro = $derived(zona?.lat == null || zona.lng == null);
	const usarPunto = $derived(desdePunto || sinCentro);
	const origen = $derived(usarPunto ? punto : { lat: zona!.lat!, lng: zona!.lng! });

	$effect(() => {
		if (open) {
			paso = 0;
			errorForm = '';
		} else borrarTransporte();
	});
	function borrarTransporte() {
		conductor = licencia = vencimiento = chapa = '';
		declarada = desdePunto = false;
		radio = undefined;
		punto = null;
	}

	async function cambiarPaso(destino: number) {
		errorForm = '';
		paso = destino;
		await tick();
		formulario?.parentElement?.scrollTo(0, 0);
		formulario?.focus({ preventScroll: true });
	}


	async function enviar(e: SubmitEvent) {
		e.preventDefault();
		if (enviando || !zona) return;
		const form = new FormData(formulario);
		const resultado = paso === 0 ? leerConductor(form) : leerTransporte(form, zona);
		if (resultado.error) { errorForm = resultado.error; return; }
		if (paso === 0) return cambiarPaso(1);
		enviando = true;
		errorForm = '';
		try {
			const res = await fetch('/api/voluntariado', { method: 'POST', body: form });
			if (!res.ok) {
				errorForm = res.status === 401 ? 'Tu sesión venció. Volvé a entrar.' : 'Revisá los datos del vehículo y tu zona.';
				return;
			}
			open = false;
			toast.success('Vehículo registrado en Mi perfil.');
		} catch {
			errorForm = 'No se pudo guardar. Revisá tu conexión.';
		} finally { enviando = false; }
	}
</script>

<Dialog bind:open size="lg" title={paso === 0 ? 'Conductor y vehículo' : 'Radio de asistencia'}>
	<form id={idForm} bind:this={formulario} onsubmit={enviar} tabindex="-1" class="grid gap-4 outline-none">
		<input type="hidden" name="accion" value="vehiculo" />
		<input type="hidden" name="zonaK" value={zonaK} />
			<input type="hidden" name="conductor" value={conductor} />
			<input type="hidden" name="licencia" value={licencia} />
			<input type="hidden" name="vencimientoLicencia" value={vencimiento} />
			<input type="hidden" name="licenciaDeclarada" value={declarada ? 'on' : ''} />
			<input type="hidden" name="chapa" value={chapa} />
			<input type="hidden" name="radioKm" value={radio ?? ''} />
			<input type="hidden" name="origenRadio" value={usarPunto ? 'punto' : 'zona'} />
			{#if usarPunto && punto}
				<input type="hidden" name="radioLat" value={punto.lat} />
				<input type="hidden" name="radioLng" value={punto.lng} />
			{/if}
		{#if paso === 0}
			<Field label="Nombre y apellido del conductor" required>
				{#snippet children({ id })}
					<Input {id} bind:value={conductor} required minlength={2} maxlength={100} autocomplete="off" />
				{/snippet}
			</Field>
			<Field label="Número de licencia" required>
				{#snippet children({ id })}
					<Input {id} bind:value={licencia} required minlength={2} maxlength={40} autocomplete="off" />
				{/snippet}
			</Field>
			<Field label="Vencimiento de la licencia" required>
				{#snippet children({ id })}
					<Input {id} type="date" bind:value={vencimiento} min={hoyEnParaguay()} required />
				{/snippet}
			</Field>
			<Field label="Chapa del vehículo" required>
				{#snippet children({ id })}
					<Input {id} bind:value={chapa} class="uppercase" required minlength={3} maxlength={15} autocomplete="off" />
				{/snippet}
			</Field>
			<label class="flex cursor-pointer items-start gap-3 text-sm">
				<input type="checkbox" required bind:checked={declarada} class="mt-0.5 size-5 shrink-0 accent-[#4c6393]" />
				Confirmo que el conductor está habilitado para manejar este vehículo y que tengo permiso para compartir sus datos.
			</label>
		{:else}
			<Field label="¿Hasta cuántos kilómetros podés ir?" required>
				{#snippet children({ id })}
					<Input {id} type="number" bind:value={radio} min={0.01} max={1000} step={0.01} required placeholder="Distancia en km" inputmode="decimal" />
				{/snippet}
			</Field>
			<div class="grid grid-cols-4 gap-2">
				{#each [5, 10, 20, 50] as km}
					<button type="button" class="opcion justify-center! px-1!" aria-pressed={radio === km} onclick={() => (radio = km)}>{km} km</button>
				{/each}
			</div>
			<fieldset>
				<legend class="mb-2 text-sm font-medium">¿Desde dónde?</legend>
				<div class="grid grid-cols-2 gap-2">
					<button type="button" class="opcion disabled:opacity-50" disabled={sinCentro} aria-pressed={!usarPunto} onclick={() => (desdePunto = false)}>Centro de {zona?.nombre}</button>
					<button type="button" class="opcion" aria-pressed={usarPunto} onclick={() => (desdePunto = true)}>Punto en el mapa</button>
				</div>
			</fieldset>
			{#if usarPunto}
				<p class="text-sm text-muted">{punto ? 'Punto seleccionado. Tocá otro lugar para cambiarlo.' : 'Tocá el mapa para marcar el punto de partida.'}</p>
			{/if}
			<MapaEmergencia {zonas} {barrios} lugares={[]} modoPin pin={origen} zonaSeleccionada={zonaK}
				radioKm={radio && radio > 0 && radio <= 1000 ? radio : 0} alturaClase="h-52" onPinChange={(coords) => { punto = coords; desdePunto = true; errorForm = ''; }} />
			<p class="text-xs text-muted">El radio es en línea recta. Solo coordinación verá el punto de partida.</p>
		{/if}
	</form>
	{#snippet footer()}
		<div class="grid w-full gap-2">
			{#if errorForm}<p role="alert" class="text-sm text-danger">{errorForm}</p>{/if}
			<div class="flex gap-2">
				<Button variant="ghost" disabled={enviando} onclick={() => paso ? cambiarPaso(0) : open = false}>
					{#if paso}<ArrowLeft/>Atrás{:else}Cancelar{/if}
				</Button>
				<Button type="submit" form={idForm} pending={enviando} disabled={paso === 1 && !origen}
					class="flex-1 bg-[#4c6393] text-white hover:bg-[#3f5582]">
					{#if paso}Guardar vehículo{:else}Continuar<ArrowRight/>{/if}
				</Button>
			</div>
		</div>
	{/snippet}
</Dialog>
<style>
	.opcion {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 4px;
		min-height: 46px;
		padding: 9px 11px;
		text-align: left;
		font-size: 13px;
		line-height: 1.3;
		font-weight: 550;
		border-radius: 12px;
		border: 1px solid var(--border);
		cursor: pointer;
	}
	.opcion:hover { background: var(--surface-secondary); }
	.opcion[aria-pressed='true'] { color: #263f6b; border-color: #4c6393; background: #e7edf8; }
</style>
