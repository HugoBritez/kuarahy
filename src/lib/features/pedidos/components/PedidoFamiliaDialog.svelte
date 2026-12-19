<script lang="ts">
	import { enhance } from '$app/forms';
	import { tick } from 'svelte';
	import SelectorUbicacion from '#lib/features/emergencia/components/SelectorUbicacion.svelte';
	import type { DatosPublicosEmergencia } from '#lib/features/emergencia/emergencia.server.js';
	import { CATEGORIAS } from '#lib/features/permisos/permisos.js';
	import SelectorZona from '#lib/shared/SelectorZona.svelte';
	import { coordenadasEnParaguay } from '#lib/shared/coordenadas.js';
	import { Button, Dialog, Field, Input, Select, Textarea, toast } from '#lib/ui/index.js';
	import { ArrowRight, ChevronLeft, MapPin, PhoneCall, Lock } from '@lucide/svelte';

	let { open = $bindable(false), zonas, barrios, zonaInicial, barrioInicial, paso, siguiente, atras }: {
		open: boolean;
		zonas: DatosPublicosEmergencia['zonas'];
		barrios: DatosPublicosEmergencia['barrios'];
		zonaInicial: string;
		barrioInicial: number | null;
		paso: number;
		siguiente: () => void;
		atras: () => void;
	} = $props();

	const idForm = $props.id();
	const etapas = ['Necesidad', 'Ubicación', 'Contacto'];
	const categorias = Object.entries(CATEGORIAS).map(([value, label]) => ({ value, label }));
	const fuentes = ['Soy de la familia', 'Soy vecino/a o familiar', 'Voluntario en terreno']
		.map(value => ({ value, label: value }));
	const opciones = $derived(zonas.map(z => ({
		id: z.k, grupo: z.grupo, nombre: z.grupo === 'Asunción' ? 'Asunción · ' + z.nombre : z.nombre
	})));

	function nuevoPedido() {
		const barrio = barrios.find(b => b.id === barrioInicial);
		return {
			categoria: '', descripcion: '', urgente: false, zonaK: barrio?.zonaK ?? zonaInicial,
			barrioId: barrio ? String(barrio.id) : '', barrioOtro: '', direccion: '',
			nombreContacto: '', telefonoContacto: '', fuente: '', consentimiento: false,
			lat: null as number | null, lng: null as number | null, mapaUrl: ''
		};
	}

	let datos = $state(nuevoPedido());
	let cantidad = $state<number | undefined>();
	let mapa = $state(false);
	let extras = $state(false);
	let enviando = $state(false);
	let error = $state('');
	let progreso: HTMLDivElement;
	const barriosZona = $derived(barrios.filter(b => b.zonaK === datos.zonaK));
	const pin = $derived(datos.lat !== null && datos.lng !== null);
	const link = $derived(datos.mapaUrl.trim());
	const ubicacion = $derived(pin || !!link);

	let sesionAbierta = false;
	$effect(() => {
		if (open === sesionAbierta) return;
		sesionAbierta = open;
		datos = nuevoPedido();
		cantidad = undefined;
		mapa = extras = false;
	});

	$effect(() => {
		if (!open) return;
		error = '';
		if (paso > 1) void tick().then(() => progreso?.focus());
	});

	function quitarPunto() {
		datos.lat = datos.lng = null;
		datos.mapaUrl = '';
		mapa = false;
	}

	function elegirZona(id: string) {
		if (datos.zonaK === id) return;
		datos.zonaK = id;
		datos.barrioId = datos.barrioOtro = '';
		quitarPunto();
	}

	function validar() {
		if (!datos.categoria) return 'Elegí qué tipo de ayuda necesitan.';
		if (datos.descripcion.trim().length < 8) return 'Contanos un poco más, al menos 8 caracteres.';
		if (paso === 1) return '';
		if (!datos.zonaK) return 'Elegí la ciudad o zona.';
		if (!datos.direccion.trim() && !ubicacion) return 'Escribí una referencia o indicá la ubicación en el mapa.';
		if (datos.lat !== null && datos.lng !== null && !coordenadasEnParaguay(datos.lat, datos.lng))
			return 'Revisá la ubicación. El punto está fuera de Paraguay.';
		if (paso === 2) return '';
		if (datos.nombreContacto.trim().length < 2) return 'Escribí el nombre de la persona de contacto.';
		if (!/^\d{8,15}$/.test(datos.telefonoContacto.replace(/\D/g, ''))) return 'Revisá el teléfono. Debe tener entre 8 y 15 números.';
		if (!datos.consentimiento) return 'Confirmá que podemos compartir los datos con coordinación.';
		return '';
	}
</script>

<Dialog bind:open size="md" title="Pedir ayuda">
	<form id={idForm} method="POST" action="/?/pedirAyudaFamilia" class="grid gap-4"
		use:enhance={({cancel, formData}) => {
			if (enviando) return cancel();
			error = validar();
			if (error) return cancel();
			if (paso < 3) {
				cancel();
				siguiente();
				return;
			}
			if (!navigator.onLine) {
				error = 'Sin conexión. Tus datos siguen acá. Volvé a intentar cuando tengas señal.';
				return cancel();
			}
			// Solo el paso actual está montado. Enviamos el pedido completo una sola vez.
			for (const [clave, valor] of Object.entries(datos)) {
				formData.set(clave, valor === true ? 'on' : valor === false || valor === null ? '' : String(valor));
			}
			formData.set('cantidadPersonas', cantidad == null ? '' : String(cantidad));
			enviando = true;
			return ({result}) => {
				enviando = false;
				if (result.type === 'success') {
					open = false;
					toast.success('Coordinación recibió tu pedido.');
				} else {
					error = result.type === 'failure' ? String(result.data?.error ?? 'Revisá los datos.')
						: 'No pudimos confirmar el envío. Revisá la conexión antes de volver a intentar.';
				}
			};
		}}>
		<div bind:this={progreso} tabindex="-1" class="grid gap-1.5 outline-none" aria-live="polite">
			<p class="text-sm font-semibold text-[#4c6393]">Paso {paso} de 3 · {etapas[paso-1]}</p>
			<div class="flex gap-1.5" aria-hidden="true">
				{#each etapas as etapa, i (etapa)}
					<span class="h-1 flex-1 rounded-full {i < paso ? 'bg-[#4c6393]' : 'bg-[#e8ecf4]'}"></span>
				{/each}
			</div>
		</div>

		{#if paso === 1}
			<div class="flex items-start gap-2 rounded-xl bg-[#fdebe9] px-3 py-2 text-sm leading-snug text-[#7f1d16]">
				<PhoneCall class="mt-0.5 size-4 shrink-0"/>
				<p>¿Hay peligro de vida o alguien atrapado? Llamá ya al <a class="font-bold underline" href="tel:132">132</a> o al <a class="font-bold underline" href="tel:911">911</a>.</p>
			</div>
			<Field label="¿Qué ayuda necesita la familia?">
				{#snippet children({id})}
					<Select {id} items={categorias} bind:value={datos.categoria} placeholder="Elegí una opción"/>
				{/snippet}
			</Field>
			<Field label="¿Qué está pasando?">
				{#snippet children({id})}
					<Textarea {id} rows={2} class="min-h-20" bind:value={datos.descripcion} placeholder="Ej. Entró agua en casa y necesitamos colchones."/>
				{/snippet}
			</Field>
			<label class="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium">
				<input type="checkbox" bind:checked={datos.urgente} class="size-5 accent-[#4c6393]"/>
				Necesitamos ayuda urgente
			</label>
		{:else if paso === 2}
			<div class="grid gap-2">
				<p class="text-sm font-medium">¿En qué ciudad está la familia?</p>
				<SelectorZona {opciones} valor={datos.zonaK} alElegir={elegirZona}/>
			</div>
			<Field label={ubicacion ? 'Referencia para llegar (opcional)' : 'Dirección o referencia para llegar'}>
				{#snippet children({id})}
					<Input {id} bind:value={datos.direccion} placeholder="Ej. Frente a la escuela"/>
				{/snippet}
			</Field>
			<button type="button" class="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#e8ecf4] px-2 text-sm font-semibold text-[#405580]" aria-expanded={mapa} onclick={() => mapa = !mapa}>
				<MapPin class="size-4"/>{mapa ? 'Ocultar mapa' : ubicacion ? 'Revisar ubicación' : 'Usar mapa, GPS o enlace'}
			</button>
			{#if mapa}
				{#key datos.zonaK}
					<SelectorUbicacion {zonas} {barrios} zonaK={datos.zonaK} barrioId={Number(datos.barrioId) || null}
						bind:lat={datos.lat} bind:lng={datos.lng} bind:mapaUrl={datos.mapaUrl}/>
				{/key}
			{/if}
			{#if ubicacion}
				<div class="flex items-center justify-between text-sm"><span>Ubicación agregada</span>
					<button type="button" class="min-h-11 cursor-pointer text-[#405580] underline" onclick={quitarPunto}>Quitar</button>
				</div>
			{/if}
			{#if datos.zonaK}
				{#if barriosZona.length}
					<Field label="Barrio (opcional)">
						{#snippet children({id})}
							<Select {id} placeholder="Elegí un barrio" value={datos.barrioId || 'ninguno'}
								items={[{value:'ninguno',label:'Sin especificar'}, ...barriosZona.map(b => ({value:String(b.id), label:b.nombre}))]}
								onValueChange={v => datos.barrioId = v === 'ninguno' ? '' : v}/>
						{/snippet}
					</Field>
				{:else}
					<Field label="Barrio (opcional)">
						{#snippet children({id})}<Input {id} bind:value={datos.barrioOtro}/>{/snippet}
					</Field>
				{/if}
			{/if}
		{:else}
			<Field label="¿A quién podemos llamar?">
				{#snippet children({id})}<Input {id} autocomplete="name" bind:value={datos.nombreContacto} placeholder="Nombre de contacto"/>{/snippet}
			</Field>
			<Field label="Celular o WhatsApp">
				{#snippet children({id})}<Input {id} type="tel" autocomplete="tel" bind:value={datos.telefonoContacto} placeholder="0981 123 456"/>{/snippet}
			</Field>
			<details bind:open={extras}>
				<summary class="cursor-pointer py-2 text-sm font-semibold text-[#405580]">Agregar datos de la familia (opcional)</summary>
				<div class="mt-2 grid gap-3">
					<Field label="¿Cuántas personas necesitan ayuda?">
						{#snippet children({id})}<Input {id} type="number" min="1" max="99" inputmode="numeric" bind:value={cantidad}/>{/snippet}
					</Field>
					<Field label="¿Quién hace el pedido?">
						{#snippet children({id})}<Select {id} items={fuentes} bind:value={datos.fuente} placeholder="Elegí una opción"/>{/snippet}
					</Field>
				</div>
			</details>
			<label class="flex cursor-pointer items-start gap-3 text-sm leading-relaxed">
				<input type="checkbox" class="mt-0.5 size-5 shrink-0 accent-[#4c6393]" bind:checked={datos.consentimiento}/>
				Autorizo a coordinación a usar el teléfono y la ubicación solo para gestionar este pedido.
			</label>
		{/if}
	</form>

	{#snippet footer()}
		<div class="grid w-full gap-2 lg:w-full!">
			{#if error}<p role="alert" class="text-sm text-danger">{error}</p>{/if}
			{#if paso === 1}
				<p class="flex items-center gap-2 text-sm text-muted"><Lock class="size-4 shrink-0"/>Solo coordinación verá tu pedido.</p>
			{/if}
			<div class="flex gap-2">
				<Button type="button" variant="ghost" disabled={enviando} onclick={() => paso === 1 ? open = false : atras()}>
					{#if paso > 1}<ChevronLeft class="size-4"/>Atrás{:else}Cancelar{/if}
				</Button>
				<Button form={idForm} type="submit" size="lg" pending={enviando} class="flex-1 bg-[#4c6393] text-white hover:bg-[#3f5582]">
					{#if paso === 3}Enviar pedido{:else}Continuar <ArrowRight class="size-4"/>{/if}
				</Button>
			</div>
		</div>
	{/snippet}
</Dialog>
