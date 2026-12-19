<script lang="ts">
	import { enhance } from '$app/forms';
	import type { DatosPublicosEmergencia } from '#lib/features/emergencia/emergencia.server.js';
	import { CATEGORIAS } from '#lib/features/permisos/permisos.js';
	import { Button, Dialog, Field, Input, Select, toast } from '#lib/ui/index.js';
	import SelectorZona from '#lib/shared/SelectorZona.svelte';
	import { recordarInscripcion } from '../voluntarios';

	let { open = $bindable(false), zonas, zonaInicial, lugarPreseleccionado, grupo, alInscribir }: {
		open: boolean;
		alInscribir: () => void;
		zonas: DatosPublicosEmergencia['zonas'];
		zonaInicial: string;
		lugarPreseleccionado: { id: string; nombre: string; zonaK: string | null } | null;
		grupo: DatosPublicosEmergencia['gruposWhatsapp'][number] | null;
	} = $props();

	const idForm = $props.id();
	const areas = Object.entries(CATEGORIAS).map(([value, label]) => ({ value, label }));
	const prioridad = ['Lambaré', 'Limpio', 'Mariano Roque Alonso'];
	const opciones = $derived(zonas.map(z => ({
		id: z.k, grupo: z.grupo, nombre: z.grupo === 'Asunción' ? 'Asunción · ' + z.nombre : z.nombre
	})).sort((a,b) => Number(prioridad.includes(b.nombre)) - Number(prioridad.includes(a.nombre))));
	let zonaK = $state('');
	let area = $state('');
	let adicionales = $state<string[]>([]);
	let enviando = $state(false);
	let error = $state('');

	$effect(() => {
		if (!open) return;
		zonaK = grupo?.zonaK || lugarPreseleccionado?.zonaK || zonaInicial;
		area = grupo?.categoria || '';
		error = '';
		adicionales = [];
	});
</script>

<Dialog bind:open size="md" title="Anotarme como voluntario"
	description={grupo?.nombre || lugarPreseleccionado?.nombre || 'Podés sumarte sin crear una cuenta.'}>
	<form id={idForm} method="POST" action="/?/inscribirVoluntario" class="grid gap-4"
		use:enhance={({ cancel }) => {
			if (enviando) return cancel();
			if (!navigator.onLine || !zonaK || !area) {
				error = !navigator.onLine ? 'Revisá tu conexión antes de enviar.' : 'Elegí tu ciudad y un área de interés.';
				return cancel();
			}
			enviando = true;
			error = '';
			return ({ result }) => {
				enviando = false;
				if (result.type === 'success') {
					recordarInscripcion(true);
					alInscribir();
					open = false;
					toast.success(grupo ? '¡Ya te anotaste! Coordinación te va a contactar por teléfono o WhatsApp.' : '¡Ya te anotaste! En Ayudar → Mi perfil podés agregar horarios y vehículo.');
				} else {
					error = result.type === 'failure' ? String(result.data?.error ?? 'Revisá los datos.') : 'No pudimos confirmar la inscripción. Volvé a intentar.';
				}
			};
		}}>
		{#if lugarPreseleccionado}<input type="hidden" name="lugarId" value={lugarPreseleccionado.id}/>{/if}
		{#if grupo}<input type="hidden" name="grupoId" value={grupo.id}/>{/if}
		<div class="grid gap-4 sm:grid-cols-2">
			<Field label="Nombre y apellido" required>
				{#snippet children({ id })}<Input {id} name="nombre" autocomplete="name" required minlength={2} maxlength={100}/>{/snippet}
			</Field>
			<Field label="Celular o WhatsApp" required>
				{#snippet children({ id })}<Input {id} name="telefono" type="tel" autocomplete="tel" required placeholder="0981 123 456"/>{/snippet}
			</Field>
		</div>
		<div class="grid gap-2">
			<p class="text-sm font-medium">Ciudad o zona</p>
			{#if grupo?.zonaK}<strong>{opciones.find(z => z.id === zonaK)?.nombre}</strong>
			{:else}<SelectorZona {opciones} valor={zonaK} alElegir={id => zonaK = id}/>{/if}
			<input type="hidden" name="zonaK" value={zonaK}/>
		</div>
		{#if grupo?.categoria}
			<p class="grid gap-1 text-sm">Área de interés<strong class="text-base">{areas.find(a => a.value === area)?.label}</strong></p>
		{:else}
		<Field label="Área de interés"  required>
			{#snippet children({ id })}
				<Select {id} items={areas} bind:value={area} placeholder="Elegí cómo querés ayudar"/>
			{/snippet}
		</Field>
		{/if}
		<input type="hidden" name="categorias" value={area}/>
		{#if area}
			<details>
				<summary class="cursor-pointer text-sm font-medium text-[#4c6393]">Sumar otras áreas (opcional)</summary>
				{#each areas.filter(a => a.value !== area) as opcion (opcion.value)}
					<label class="flex min-h-11 items-center gap-2 text-sm">
						<input type="checkbox" name="categorias" value={opcion.value} bind:group={adicionales} class="size-4 accent-[#4c6393]"/>{opcion.label}
					</label>
				{/each}
			</details>
		{/if}
		<label class="flex cursor-pointer items-start gap-3 text-sm leading-relaxed">
			<input type="checkbox" name="consentimiento" required class="mt-0.5 size-5 shrink-0 accent-[#4c6393]"/>
			Acepto que Kuarahy guarde mis datos y que coordinación me contacte para organizar la ayuda.
		</label>
	</form>
	{#snippet footer()}
		<div class="grid w-full gap-2">
			{#if error}<p role="alert" class="text-sm text-danger">{error}</p>{/if}
			<div class="flex items-center gap-2">
				<Button variant="ghost" disabled={enviando} onclick={() => open = false}>Cancelar</Button>
				<Button type="submit" form={idForm} size="lg" pending={enviando} class="flex-1 bg-[#4c6393] text-white hover:bg-[#3f5582]">Anotarme</Button>
			</div>
		</div>
	{/snippet}
</Dialog>
