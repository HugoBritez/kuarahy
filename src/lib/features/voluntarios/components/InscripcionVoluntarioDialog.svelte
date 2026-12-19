<script lang="ts">
	import MapaEmergencia from '#lib/features/emergencia/components/MapaEmergencia.svelte';
	import type { DatosPublicosEmergencia } from '#lib/features/emergencia/emergencia.server.js';
	import { HORARIOS, recordarInscripcion } from '../voluntarios';
	import { leerConductor, leerTransporte, hoyEnParaguay } from '../transporte.js';
	import { enhance } from '$app/forms';
	import { tick } from 'svelte';
	import { CATEGORIAS, type Categoria } from '#lib/features/permisos/permisos.js';
	import { Button, Dialog, Field, Input, toast } from '#lib/ui/index.js';
	import SelectorZona from '#lib/shared/SelectorZona.svelte';
	import { ArrowLeft, ArrowRight, Check, ShieldCheck } from '@lucide/svelte';

	interface Props {
		open: boolean;
		zonas: DatosPublicosEmergencia['zonas'];
		barrios: DatosPublicosEmergencia['barrios'];
		lugarPreseleccionado?: { id: string; nombre: string; zonaK: string | null } | null;
	}

	let { open = $bindable(false), zonas, barrios, lugarPreseleccionado = null }: Props = $props();
	let paso = $state(0);
	let zonaK = $state('');
	let seleccionadas = $state<Categoria[]>([]);
	let disponibilidad = $state('');
	let tieneVehiculo = $state(false);
	let consentimiento = $state(false);
	let nombre = $state('');
	let telefono = $state('');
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
	const pasos = $derived(['¿En qué podés ayudar?', '¿Dónde y cuándo?', ...(tieneVehiculo ? ['Conductor y vehículo', 'Radio de asistencia'] : []), '¿Cómo te contactamos?']);
	const ultimo = $derived(pasos.length - 1);

	function borrarTransporte() {
		conductor = licencia = vencimiento = chapa = '';
		declarada = desdePunto = false;
		radio = undefined;
		punto = null;
	}

	function continuar() {
		if (!formulario.reportValidity()) return;
		if (tieneVehiculo && zona && (paso === 2 || paso === 3)) {
			const datos = new FormData(formulario);
			const resultado = paso === 2 ? leerConductor(datos) : leerTransporte(datos, zona);
			if (resultado.error) {
				errorForm = resultado.error;
				return;
			}
		}
		cambiarPaso(paso + 1);
	}
	const opciones = $derived(zonas.map(z => ({
		id: z.k, grupo: z.grupo, nombre: z.grupo === 'Asunción' ? 'Asunción · ' + z.nombre : z.nombre
	})));
	const categorias = Object.entries(CATEGORIAS) as [Categoria, string][];


	$effect(() => {
		if (!open) {
			borrarTransporte();
			nombre = telefono = '';
			return;
		}
		paso = 0;
		zonaK = lugarPreseleccionado?.zonaK ?? '';
		seleccionadas = [];
		disponibilidad = nombre = telefono = errorForm = '';
		tieneVehiculo = consentimiento = false;
	});

	async function cambiarPaso(destino: number) {
		errorForm = '';
		paso = destino;
		await tick();
		formulario?.parentElement?.scrollTo(0, 0);
		formulario?.focus({ preventScroll: true });
	}

	function alternar(c: Categoria) {
		seleccionadas = seleccionadas.includes(c) ? seleccionadas.filter(v => v !== c) : [...seleccionadas, c];
	}
</script>

<Dialog bind:open size="lg" title="Anotarme como voluntario"
	description={lugarPreseleccionado ? lugarPreseleccionado.nombre : 'Sin cuenta. Tus datos no se publican.'}>
	<form id={idForm} bind:this={formulario} tabindex="-1" method="POST" action="/?/inscribirVoluntario"
		class="flex flex-col gap-4 outline-none"
		use:enhance={({ cancel }) => {
			if (paso !== ultimo || enviando) return cancel();
			if (!navigator.onLine) {
				cancel();
				errorForm = 'Sin conexión. No se envió nada. Volvé a intentar cuando tengas señal.';
				return;
			}
			enviando = true;
			errorForm = '';
			return ({ result }) => {
				enviando = false;
				if (result.type === 'success') {
					open = false;
					nombre = telefono = '';
					consentimiento = false;
					recordarInscripcion(true);
					toast.success('¡Gracias por sumarte! Encontrá tu perfil en Ayudar → Mi voluntariado.');
				} else if (result.type === 'failure') {
					if ((result.data as { transporte?: boolean })?.transporte) paso = 2;
					errorForm = (result.data as { error?: string })?.error ?? 'Revisá los datos de inscripción.';
				} else {
					errorForm = 'No pudimos confirmar el envío. Verificá el estado antes de repetirlo.';
				}
			};
		}}>
		{#if lugarPreseleccionado}<input type="hidden" name="lugarId" value={lugarPreseleccionado.id} />{/if}
		{#each seleccionadas as cat (cat)}<input type="hidden" name="categorias" value={cat} />{/each}
		<input type="hidden" name="zonaK" value={zonaK} />
		<input type="hidden" name="disponibilidad" value={disponibilidad} />
		{#if tieneVehiculo}
			<input type="hidden" name="tieneVehiculo" value="on" />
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
		{/if}

		<div aria-live="polite">
			<div class="mb-3 flex gap-1.5" aria-hidden="true">
				{#each pasos as _, i}<span class="h-1 flex-1 rounded-full {i <= paso ? 'bg-[#4c6393]' : 'bg-default'}"></span>{/each}
			</div>
			<div class="flex items-center justify-between gap-2">
				<h2 class="text-lg font-semibold tracking-tight">{pasos[paso]}</h2>
				<span class="shrink-0 text-xs text-muted">{paso + 1} de {pasos.length}</span>
			</div>
		</div>

		{#if paso === 0}
			<p class="-mt-2 text-sm text-muted">Elegí una o más áreas. La primera será tu principal.</p>
			<div class="grid grid-cols-2 gap-2" role="group" aria-label="Áreas de voluntariado">
				{#each categorias as [clave, etiqueta] (clave)}
					{@const activa = seleccionadas.includes(clave)}
					<button type="button" aria-pressed={activa} onclick={() => alternar(clave)} class="opcion">
						{etiqueta}
						{#if activa}<Check class="size-4 shrink-0" />{/if}
					</button>
				{/each}
			</div>
		{:else if paso === 1}
			<div class="grid gap-2">
				<p class="text-sm font-medium">Ciudad o zona donde podés ayudar</p>
				<SelectorZona {opciones} valor={zonaK} alElegir={(id) => { if (zonaK !== id) punto = null; zonaK = id; }} />
			</div>
			<fieldset>
				<legend class="mb-2 text-sm font-medium">Disponibilidad <span class="font-normal text-muted">(opcional)</span></legend>
				<div class="grid grid-cols-2 gap-2">
					{#each HORARIOS as horario}
						<button type="button" class="opcion" aria-pressed={disponibilidad === horario}
							onclick={() => (disponibilidad = disponibilidad === horario ? '' : horario)}>
							{horario}{#if disponibilidad === horario}<Check class="size-4" />{/if}
						</button>
					{/each}
				</div>
			</fieldset>
			<label class="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
				<input type="checkbox" bind:checked={tieneVehiculo} onchange={(e) => { if (!e.currentTarget.checked) borrarTransporte(); }} class="size-5 shrink-0 accent-[#4c6393]" />
				Tengo vehículo para trasladar materiales o equipos.
			</label>
		{:else if tieneVehiculo && paso === 2}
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
		{:else if tieneVehiculo && paso === 3}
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
		{:else}
			<div class="rounded-xl bg-field p-3 text-sm">
				<strong>{opciones.find(o => o.id === zonaK)?.nombre}</strong>{disponibilidad ? ' · ' + disponibilidad : ''}
				{#if tieneVehiculo}<p class="text-sm">Vehículo · {radio} km desde {usarPunto ? 'el punto marcado' : 'el centro de la zona'}</p>{/if}
				<p class="mt-1 text-xs text-muted">{seleccionadas.map(c => CATEGORIAS[c]).join(' · ')}</p>
			</div>
			<Field label="Nombre y apellido" required>
				{#snippet children({ id })}
					<Input {id} name="nombre" bind:value={nombre} autocomplete="name" required minlength={2} maxlength={100} />
				{/snippet}
			</Field>
			<Field label="Celular o WhatsApp" required>
				{#snippet children({ id })}
					<Input {id} name="telefono" bind:value={telefono} type="tel" autocomplete="tel" required placeholder="0981 123 456" />
				{/snippet}
			</Field>
			<label class="flex cursor-pointer items-start gap-3 text-sm leading-relaxed">
				<input type="checkbox" name="consentimiento" bind:checked={consentimiento} required class="mt-0.5 size-5 shrink-0 accent-[#4c6393]" />
				Acepto que Kuarahy guarde mi nombre y teléfono{tieneVehiculo ? ', los datos del conductor, la licencia, la chapa y la zona de asistencia' : ''} solo para contactarme y coordinar tareas durante esta emergencia.
			</label>
			<p class="flex items-center gap-1.5 text-xs text-muted"><ShieldCheck class="size-4" /> Tus datos son privados y nunca se publican.</p>
		{/if}
	</form>
	{#snippet footer()}
		<div class="grid w-full! gap-2">
			{#if errorForm}<p role="alert" class="text-sm text-danger">{errorForm}</p>{/if}
			<div class="flex items-center gap-2">
				<Button variant="ghost" size="lg" class="px-2 text-sm" disabled={enviando} onclick={() => paso ? cambiarPaso(paso - 1) : (open = false)}>
					{#if paso}<ArrowLeft /> Atrás{:else}Cancelar{/if}
				</Button>
				{#if paso < ultimo}
					<Button size="lg" class="flex-1 bg-[#4c6393] text-white hover:bg-[#3f5582]"
						disabled={paso === 0 ? !seleccionadas.length : !zonaK || (paso === 3 && !origen)} onclick={continuar}>
						Continuar <ArrowRight />
					</Button>
				{:else}
					<Button type="submit" form={idForm} size="lg" pending={enviando} class="flex-1 bg-[#4c6393] px-2 text-sm text-white hover:bg-[#3f5582]">
						Confirmar inscripción
					</Button>
				{/if}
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
