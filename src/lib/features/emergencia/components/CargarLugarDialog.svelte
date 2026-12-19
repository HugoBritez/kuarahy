<script lang="ts">
	import { enhance } from '$app/forms';
	import { refreshAll } from '$app/navigation';
	import { Button, Dialog, Field, Input, Textarea, toast } from '#lib/ui/index.js';
	import { fieldClass } from '#lib/ui/utils.js';
	import SelectorUbicacion from './SelectorUbicacion.svelte';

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
		tiposTarea: { k: string; nombre: string }[];
		onLugarCreado?: (lugarId: string) => void;
	}

	let {
		open = $bindable(false),
		zonas,
		barrios,
		tiposTarea,
		onLugarCreado
	}: Props = $props();

	let zonaK = $state('lambare');
	let barrioIdStr = $state('');
	let barrioOtro = $state('');
	let tipoK = $state('voluntarios');
	let lat = $state<number | null>(null);
	let lng = $state<number | null>(null);
	let mapaUrl = $state('');
	let tipoFuente = $state('Estoy en el lugar');
	let fuenteDetalle = $state('');
	let enviando = $state(false);
	let errorForm = $state<string | null>(null);

	const TIPOS_FUENTE = [
		'Estoy en el lugar',
		'Soy de la organización',
		'Vecino / voluntario',
		'Publicación oficial o prensa'
	];

	const barriosDeZona = $derived(barrios.filter((b) => b.zonaK === zonaK));
	const barrioIdNum = $derived(barrioIdStr ? Number(barrioIdStr) : null);

	$effect(() => {
		// Al cambiar de zona limpiamos el barrio oficial previo.
		void zonaK;
		barrioIdStr = '';
	});
</script>

<Dialog
	bind:open
	size="lg"
	title="Sumar un lugar que necesita voluntarios"
	description="Cargá un punto comunitario, refugio, centro de acopio u olla popular. Si es el pedido privado de una familia particular, usá «Mandar ubicación de familia»."
>
	<form
		method="POST"
		action="/?/cargarLugar"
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
					const nuevoId = (result.data as { lugarId?: string } | undefined)?.lugarId;
					lat = null;
					lng = null;
					mapaUrl = '';
					toast.success('¡Lugar sumado al mapa! Coordinación lo revisará para verificarlo.');
					await refreshAll();
					if (nuevoId && onLugarCreado && open) onLugarCreado(nuevoId);
					else open = false;
				} else if (result.type === 'failure') {
					errorForm =
						(result.data as { error?: string } | undefined)?.error ??
						'Revisá los campos obligatorios.';
				}
			};
		}}
	>
		<Field label="Nombre del lugar o punto" required>
			{#snippet children({ id })}
				<Input
					{id}
					name="nombre"
					required
					placeholder="Ej.: Parroquia San Miguel · olla popular y acopio"
				/>
			{/snippet}
		</Field>

		<div class="grid gap-3 sm:grid-cols-2">
			<Field label="¿Qué tarea hace falta?" required>
				{#snippet children({ id })}
					<select {id} name="tipoK" class={fieldClass} bind:value={tipoK} required>
						{#each tiposTarea as t (t.k)}
							<option value={t.k}>{t.nombre}</option>
						{/each}
					</select>
				{/snippet}
			</Field>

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
		</div>

		<div class="grid gap-3 sm:grid-cols-2">
			{#if barriosDeZona.length > 0}
				<Field label="Barrio">
					{#snippet children({ id })}
						<select {id} name="barrioId" class={fieldClass} bind:value={barrioIdStr}>
							<option value="">Elegir barrio (opcional)</option>
							{#each barriosDeZona as b (b.id)}
								<option value={String(b.id)}>{b.nombre}</option>
							{/each}
						</select>
					{/snippet}
				</Field>
			{:else}
				<Field label="Barrio o compañía">
					{#snippet children({ id })}
						<Input
							{id}
							name="barrioOtro"
							bind:value={barrioOtro}
							placeholder="Ej.: Valle Apu'a, Tarumandy, Centro…"
						/>
					{/snippet}
				</Field>
			{/if}

			<Field label="Dirección o referencia">
				{#snippet children({ id })}
					<Input
						{id}
						name="direccion"
						placeholder="Ej.: Al lado de la cancha / Av. Cacique Lambaré esq. …"
					/>
				{/snippet}
			</Field>
		</div>

		<!-- Selector con Pin en mapa, GPS del celular o link de Google Maps -->
		<SelectorUbicacion
			{zonas}
			{barrios}
			{zonaK}
			barrioId={barrioIdNum}
			bind:lat
			bind:lng
			bind:mapaUrl
		/>

		<Field
			label="¿Qué voluntarios o manos necesitan?"
			description="No incluyas alias ni cuentas bancarias personales."
			required
		>
			{#snippet children({ id })}
				<Textarea
					{id}
					name="queNecesitan"
					rows={3}
					required
					placeholder="Ej.: Necesitan 10 personas para clasificar ropa y cocinar para 180 familias, y una camioneta para repartir."
				/>
			{/snippet}
		</Field>

		<div class="grid gap-3 sm:grid-cols-2">
			<Field label="Días y horario">
				{#snippet children({ id })}
					<Input {id} name="horario" placeholder="Ej.: Hoy de 14:00 a 20:00" />
				{/snippet}
			</Field>

			<Field label="¿Quiénes llevan el lugar?">
				{#snippet children({ id })}
					<Input {id} name="quienes" placeholder="Ej.: Comisión vecinal / Parroquia / Grupo…" />
				{/snippet}
			</Field>
		</div>

		<Field
			label="Teléfono de referencia para coordinación (privado)"
			description="No se publica en la web pública: solo lo ve el equipo coordinador para verificar."
		>
			{#snippet children({ id })}
				<Input {id} name="contacto" type="tel" placeholder="Ej.: Ana 0981 000 000" />
			{/snippet}
		</Field>

		<!-- Fuente obligatoria del dato -->
		<Field label="Fuente del dato" required>
			{#snippet children({ id })}
				<div class="flex flex-col gap-2">
					<div class="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Tipo de fuente">
						{#each TIPOS_FUENTE as tf (tf)}
							<button
								type="button"
								onclick={() => (tipoFuente = tf)}
								class="cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition-colors {tipoFuente ===
								tf
									? 'border-[#4c6393] bg-[#4c6393] text-white'
									: 'border-border bg-white text-foreground hover:bg-default/50'}"
							>
								{tf}
							</button>
						{/each}
					</div>
					<input type="hidden" name="tipoFuente" value={tipoFuente} />
					<Input
						{id}
						name="fuente"
						bind:value={fuenteDetalle}
						placeholder="Detalle opcional (ej. Instagram @..., referente del albergue)"
					/>
				</div>
			{/snippet}
		</Field>

		{#if errorForm}
			<p class="rounded-xl bg-danger-soft px-3 py-2 text-xs text-danger-soft-foreground" role="alert">
				{errorForm}
			</p>
		{/if}

		<div class="flex justify-end gap-2 pt-1">
			<Button type="button" variant="ghost" onclick={() => (open = false)}>Cancelar</Button>
			<Button type="submit" pending={enviando}>Publicar lugar</Button>
		</div>
	</form>
</Dialog>
