<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { Button, Dialog, Field, Input, Textarea, toast } from '#lib/ui/index.js';
	import { fieldClass } from '#lib/ui/utils.js';

	interface Props {
		open: boolean;
		zonas: { k: string; nombre: string; grupo: string }[];
		tiposOrganizacion: { k: string; nombre: string }[];
	}

	let { open = $bindable(false), zonas, tiposOrganizacion }: Props = $props();

	let enviando = $state(false);
	let errorForm = $state<string | null>(null);
</script>

<Dialog
	bind:open
	size="md"
	title="Sumar mi organización o grupo"
	description="Si tu organización, parroquia, club o red de voluntarios está recibiendo manos en Asunción o Central, sumala al directorio."
>
	<form
		method="POST"
		action="/?/cargarOrg"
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
					toast.success('Organización sumada. Coordinación la revisará para verificarla.');
					await invalidateAll();
				} else if (result.type === 'failure') {
					errorForm =
						(result.data as { error?: string } | undefined)?.error ??
						'Revisá los datos de la organización.';
				}
			};
		}}
	>
		<Field label="Nombre de la organización o grupo" required>
			{#snippet children({ id })}
				<Input {id} name="nombre" required placeholder="Ej.: Pastoral Social de Lambaré" />
			{/snippet}
		</Field>

		<div class="grid gap-3 sm:grid-cols-2">
			<Field label="Tipo" required>
				{#snippet children({ id })}
					<select {id} name="tipoK" class={fieldClass} required>
						{#each tiposOrganizacion as t (t.k)}
							<option value={t.k}>{t.nombre}</option>
						{/each}
					</select>
				{/snippet}
			</Field>

			<Field label="Zona principal">
				{#snippet children({ id })}
					<select {id} name="zonaK" class={fieldClass}>
						<option value="">Varias zonas / Todo Central y Asunción</option>
						{#each zonas as z (z.k)}
							<option value={z.k}>{z.nombre} ({z.grupo})</option>
						{/each}
					</select>
				{/snippet}
			</Field>
		</div>

		<Field
			label="¿Qué tareas realizan y dónde suman voluntarios?"
			description="No incluyas alias ni cuentas bancarias personales."
			required
		>
			{#snippet children({ id })}
				<Textarea
					{id}
					name="queHacen"
					rows={3}
					required
					placeholder="Ej.: Ollas populares, clasificación de kits y cuadrillas de limpieza los fines de semana."
				/>
			{/snippet}
		</Field>

		<Field label="Redes sociales o web pública">
			{#snippet children({ id })}
				<Input {id} name="redes" placeholder="Ej.: Instagram @... o sitio web" />
			{/snippet}
		</Field>

		<Field
			label="Contacto para el equipo coordinador (privado)"
			description="Solo lo ve coordinación para validar la organización."
		>
			{#snippet children({ id })}
				<Input {id} name="contacto" placeholder="Nombre y teléfono de referente" />
			{/snippet}
		</Field>

		{#if errorForm}
			<p class="rounded-xl bg-danger-soft px-3 py-2 text-xs text-danger-soft-foreground" role="alert">
				{errorForm}
			</p>
		{/if}

		<div class="flex justify-end gap-2 pt-1">
			<Button type="button" variant="ghost" onclick={() => (open = false)}>Cancelar</Button>
			<Button type="submit" pending={enviando}>Sumar organización</Button>
		</div>
	</form>
</Dialog>
