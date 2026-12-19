<script lang="ts">
	import { enhance } from '$app/forms';
	import SelectorUbicacion from '#lib/features/emergencia/components/SelectorUbicacion.svelte';
	import { CATEGORIAS, type Categoria } from '#lib/features/permisos/permisos.js';
	import { Button, Dialog, Field, Input, Textarea, toast } from '#lib/ui/index.js';
	import { fieldClass } from '#lib/ui/utils.js';
	import { Lock, PhoneCall } from '@lucide/svelte';

	interface ZonaItem {
		k: string;
		nombre: string;
		grupo: string;
		lat: number | null;
		lng: number | null;
		zoom: number | null;
	}

	interface BarrioItem {
		id: number;
		nombre: string;
		zonaK: string;
		lat: number | null;
		lng: number | null;
		poligono: string | null;
	}

	interface Props {
		open: boolean;
		zonas: ZonaItem[];
		barrios: BarrioItem[];
	}

	let { open = $bindable(false), zonas, barrios }: Props = $props();

	let zonaK = $state('lambare');
	let barrioIdStr = $state('');
	let barrioOtro = $state('');
	let categoria = $state<Categoria>('alimentacion');
	let urgente = $state(false);
	let lat = $state<number | null>(null);
	let lng = $state<number | null>(null);
	let mapaUrl = $state('');
	let fuente = $state('Soy de la familia');
	let consentimiento = $state(false);
	let enviando = $state(false);
	let errorForm = $state<string | null>(null);

	const FUENTES = ['Soy de la familia', 'Soy vecino/a o familiar', 'Voluntario en terreno'];
	const LISTA_CATEGORIAS = Object.entries(CATEGORIAS) as [Categoria, string][];

	const barriosDeZona = $derived(barrios.filter((b) => b.zonaK === zonaK));
	const barrioIdNum = $derived(barrioIdStr ? Number(barrioIdStr) : null);

	$effect(() => {
		void zonaK;
		barrioIdStr = '';
	});
</script>

<Dialog
	bind:open
	size="lg"
	title="Pedir ayuda para una familia"
	description="Este formulario es privado: nunca aparece en el mapa público. Solo lo recibe el equipo coordinador de esa ciudad."
>
	<form
		method="POST"
		action="/?/pedirAyudaFamilia"
		class="flex flex-col gap-3.5 pb-2"
		use:enhance={({ cancel }) => {
			if (!navigator.onLine) {
				cancel();
				errorForm = 'Sin conexión. No se envió nada. Volvé a intentar cuando tengas señal.';
				return;
			}
			enviando = true;
			errorForm = null;
			return async ({ result }) => {
				enviando = false;
				if (result.type === 'error') {
					errorForm = 'No se pudo confirmar el envío. Comprobá la conexión y verificá el estado antes de repetirlo.';
				} else if (result.type === 'success') {
					open = false;
					lat = null;
					lng = null;
					mapaUrl = '';
					consentimiento = false;
					urgente = false;
					toast.success('Pedido recibido en forma privada por el equipo coordinador.');
				} else if (result.type === 'failure') {
					errorForm =
						(result.data as { error?: string } | undefined)?.error ??
						'Revisá los datos obligatorios.';
				}
			};
		}}
	>
		<!-- Aviso no negociable 132 / 911 -->
		<div class="flex items-start gap-2.5 rounded-2xl border border-[#f0c0bb] bg-[#fdebe9] p-3 text-xs text-[#7f1d16]">
			<PhoneCall class="mt-0.5 size-4 shrink-0 text-danger" />
			<p class="leading-relaxed">
				<strong>¿Hay riesgo de vida o alguien atrapado ahora mismo?</strong> No esperes respuesta por
				la web: llamá primero al
				<a href="tel:132" class="font-extrabold underline">132</a> (Bomberos) o al
				<a href="tel:911" class="font-extrabold underline">911</a>.
			</p>
		</div>

		<div class="flex items-center gap-2 rounded-xl bg-[#e8ecf4] px-3 py-2 text-xs text-navy">
			<Lock class="size-3.5 shrink-0" />
			<span>Datos protegidos: no se publican en internet ni en el mapa abierto.</span>
		</div>

		<div class="grid gap-3 sm:grid-cols-2">
			<Field label="Ciudad o zona" required>
				{#snippet children({ id })}
					<select {id} name="zonaK" class={fieldClass} bind:value={zonaK} required>
						<optgroup label="Central">
							{#each zonas.filter((z) => z.grupo === 'Central') as z (z.k)}
								<option value={z.k}>{z.nombre}</option>
							{/each}
						</optgroup>
						<optgroup label="Asunción">
							{#each zonas.filter((z) => z.grupo === 'Asunción') as z (z.k)}
								<option value={z.k}>Asunción · {z.nombre}</option>
							{/each}
						</optgroup>
					</select>
				{/snippet}
			</Field>

			<Field label="Necesidad principal" required>
				{#snippet children({ id })}
					<select {id} name="categoria" class={fieldClass} bind:value={categoria} required>
						{#each LISTA_CATEGORIAS as [clave, nombre] (clave)}
							<option value={clave}>{nombre}</option>
						{/each}
					</select>
				{/snippet}
			</Field>
		</div>

		<div class="grid gap-3 sm:grid-cols-2">
			{#if barriosDeZona.length > 0}
				<Field label="Barrio">
					{#snippet children({ id })}
						<select {id} name="barrioId" class={fieldClass} bind:value={barrioIdStr}>
							<option value="">Elegir barrio</option>
							{#each barriosDeZona as b (b.id)}
								<option value={String(b.id)}>{b.nombre}</option>
							{/each}
						</select>
					{/snippet}
				</Field>
			{:else}
				<Field label="Barrio o asentamiento">
					{#snippet children({ id })}
						<Input {id} name="barrioOtro" bind:value={barrioOtro} placeholder="Nombre del barrio" />
					{/snippet}
				</Field>
			{/if}

			<Field label="Personas en la casa (aprox.)">
				{#snippet children({ id })}
					<Input
						{id}
						name="cantidadPersonas"
						type="number"
						min="1"
						max="99"
						placeholder="Ej.: 5"
					/>
				{/snippet}
			</Field>
		</div>

		<SelectorUbicacion
			{zonas}
			{barrios}
			{zonaK}
			barrioId={barrioIdNum}
			bind:lat
			bind:lng
			bind:mapaUrl
		/>

		<Field label="Dirección o señas para llegar">
			{#snippet children({ id })}
				<Input
					{id}
					name="direccion"
					placeholder="Calle, portón, color de casa o referencia cercana"
				/>
			{/snippet}
		</Field>

		<Field label="¿Qué necesita la familia?" required>
			{#snippet children({ id })}
				<Textarea
					{id}
					name="descripcion"
					rows={3}
					required
					placeholder="Contanos qué pasó (agua en la casa, techo dañado, adultos mayores, medicamentos, colchones, alimentos…)"
				/>
			{/snippet}
		</Field>

		<label class="inline-flex cursor-pointer items-center gap-2.5 rounded-xl border border-[#f3c4bf] bg-[#fdebe9]/60 px-3 py-2 text-xs font-semibold text-[#8f231b] select-none">
			<input
				type="checkbox"
				name="urgente"
				bind:checked={urgente}
				class="size-4 accent-[#b5362d] rounded-xs"
			/>
			Marcar como urgente (niños pequeños, personas postradas o agua subiendo rápido)
		</label>

		<div class="grid gap-3 sm:grid-cols-2">
			<Field label="Nombre de contacto" required>
				{#snippet children({ id })}
					<Input {id} name="nombreContacto" required placeholder="A quién llamar o escribir" />
				{/snippet}
			</Field>

			<Field label="Teléfono / WhatsApp" required>
				{#snippet children({ id })}
					<Input
						{id}
						name="telefonoContacto"
						type="tel"
						required
						placeholder="Ej.: 0981 000 000"
					/>
				{/snippet}
			</Field>
		</div>

		<div class="flex flex-col gap-1.5">
			<span class="text-xs font-semibold text-muted">¿Quién carga este pedido?</span>
			<div class="flex flex-wrap gap-1.5">
				{#each FUENTES as f (f)}
					<button
						type="button"
						onclick={() => (fuente = f)}
						class="cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition-colors {fuente ===
						f
							? 'border-[#4c6393] bg-[#4c6393] text-white'
							: 'border-border bg-white text-foreground hover:bg-default/50'}"
					>
						{f}
					</button>
				{/each}
			</div>
			<input type="hidden" name="fuente" value={fuente} />
		</div>

		<label class="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-border bg-background/70 p-3 text-xs leading-relaxed select-none">
			<input
				type="checkbox"
				name="consentimiento"
				bind:checked={consentimiento}
				required
				class="mt-0.5 size-4 shrink-0 accent-[#4c6393] rounded-xs"
			/>
			<span>
				Autorizo enviar esta ubicación y teléfono al equipo coordinador de Kuarahy únicamente para
				gestionar ayuda durante la emergencia.
			</span>
		</label>

		{#if errorForm}
			<p class="rounded-xl bg-danger-soft px-3 py-2 text-xs text-danger-soft-foreground" role="alert">
				{errorForm}
			</p>
		{/if}

		<div class="flex justify-end gap-2 pt-1">
			<Button type="button" variant="ghost" onclick={() => (open = false)}>Cancelar</Button>
			<Button type="submit" pending={enviando}>Enviar pedido privado</Button>
		</div>
	</form>
</Dialog>
