<script lang="ts">
	import { enhance } from '$app/forms';
	import { CATEGORIAS, esCategoria, esRol, ROLES, ROLES_CLAVES } from '#lib/features/permisos/permisos.js';
	import { Button, Field, Input, toast } from '#lib/ui/index.js';
	import { fieldClass } from '#lib/ui/utils.js';
	import type { DatosEquipo } from '../equipo.server';

	/** Lo que devuelve cualquiera de las acciones de la página. */
	type ResultadoEquipo = { accion?: string; error?: string; link?: string; email?: string };

	let { data, form }: { data: DatosEquipo; form?: ResultadoEquipo | null } = $props();

	let rol = $state<string>('coordinador_zona');
	const esGlobal = $derived(esRol(rol) && ROLES[rol].global);

	const nombreZona = $derived(new Map(data.zonas.map((z) => [z.k, z.nombre])));
	function donde(zonaK: string | null, categoria: string | null) {
		const partes = [
			zonaK ? (nombreZona.get(zonaK) ?? zonaK) : 'Todas las zonas',
			esCategoria(categoria) ? CATEGORIAS[categoria] : null
		];
		return partes.filter(Boolean).join(' · ');
	}
	const etiquetaRol = (r: string) => (esRol(r) ? ROLES[r].etiqueta : r);

	async function copiar(link: string) {
		await navigator.clipboard.writeText(link);
		toast.success('Link copiado');
	}
</script>

<h1 class="text-2xl font-semibold tracking-tight">Equipo y permisos</h1>

<section class="flex flex-col gap-4 rounded-2xl border border-border p-4">
	<h2 class="font-medium">Invitar a alguien</h2>
	<form method="POST" action="?/invitar" use:enhance class="flex flex-col gap-4">
		<Field label="Email de su cuenta de Google" required>
			{#snippet children({ id })}
				<Input {id} name="email" type="email" autocomplete="off" required />
			{/snippet}
		</Field>
		<Field label="Rol" description={esRol(rol) ? ROLES[rol].descripcion : undefined} required>
			{#snippet children({ id })}
				<select {id} name="rol" class={fieldClass} bind:value={rol}>
					{#each ROLES_CLAVES as r (r)}
						<option value={r}>{ROLES[r].etiqueta}</option>
					{/each}
				</select>
			{/snippet}
		</Field>
		{#if !esGlobal}
			<Field label="Zona" description="Vacía = todas las zonas.">
				{#snippet children({ id })}
					<select {id} name="zona" class={fieldClass}>
						<option value="">Todas las zonas</option>
						{#each data.zonas as z (z.k)}
							<option value={z.k}>{z.nombre} ({z.grupo})</option>
						{/each}
					</select>
				{/snippet}
			</Field>
			<Field label="Categoría" description="Vacía = todas las categorías.">
				{#snippet children({ id })}
					<select {id} name="categoria" class={fieldClass}>
						<option value="">Todas las categorías</option>
						{#each Object.entries(CATEGORIAS) as [k, nombre] (k)}
							<option value={k}>{nombre}</option>
						{/each}
					</select>
				{/snippet}
			</Field>
		{/if}
		{#if form?.accion === 'invitar' && form.error}
			<p class="text-sm text-danger" role="alert">{form.error}</p>
		{/if}
		<Button type="submit" size="lg">Crear invitación</Button>
	</form>

	{#if form?.accion === 'invitar' && form.link}
		<div class="flex flex-col gap-2 rounded-xl bg-default p-3 text-sm">
			<p>
				Mandale este link a <strong class="break-all">{form.email}</strong> (por ejemplo, por WhatsApp).
				Vale 7 días y solo se muestra ahora.
			</p>
			<code class="break-all">{form.link}</code>
			<Button type="button" variant="secondary" onclick={() => form?.link && copiar(form.link)}>Copiar link</Button>
		</div>
	{/if}
</section>

{#if form && 'error' in form && form.accion !== 'invitar' && form.error}
	<p class="rounded-2xl bg-danger-soft p-4 text-sm text-danger-soft-foreground" role="alert">
		{form.error}
	</p>
{/if}

{#if data.invitaciones.length > 0}
	<section class="flex flex-col gap-2">
		<h2 class="font-medium">Invitaciones pendientes</h2>
		<ul class="flex flex-col gap-2">
			{#each data.invitaciones as inv (inv.id)}
				<li class="flex items-center justify-between gap-3 rounded-2xl border border-border p-4 text-sm">
					<div class="min-w-0">
						<p class="font-medium break-all">{inv.email}</p>
						<p class="text-muted">
							{etiquetaRol(inv.rol)} · {donde(inv.zonaK, inv.categoria)}
							{#if inv.vencida}· <span class="text-danger">vencida</span>{/if}
						</p>
					</div>
					<form method="POST" action="?/revocar" use:enhance>
						<input type="hidden" name="id" value={inv.id} />
						<Button type="submit" variant="ghost" size="sm">Cancelar</Button>
					</form>
				</li>
			{/each}
		</ul>
	</section>
{/if}

<section class="flex flex-col gap-2">
	<h2 class="font-medium">Personas</h2>
	<ul class="flex flex-col gap-2">
		{#each data.personas as p (p.id)}
			<li class="flex flex-col gap-2 rounded-2xl border border-border p-4 text-sm">
				<div>
					<p class="font-medium">{p.nombre}</p>
					<p class="text-muted break-all">{p.email}</p>
				</div>
				{#if p.asignaciones.length === 0}
					<p class="text-muted">Sin permisos.</p>
				{/if}
				{#each p.asignaciones as a (a.id)}
					<div class="flex items-center justify-between gap-3 rounded-xl bg-default px-3 py-2">
						<span>{etiquetaRol(a.rol)} · {donde(a.zonaK, a.categoria)}</span>
						<form
							method="POST"
							action="?/quitar"
							use:enhance={({ cancel }) => {
								if (!confirm(`¿Quitarle a ${p.nombre} el rol ${etiquetaRol(a.rol)}?`)) cancel();
							}}
						>
							<input type="hidden" name="id" value={a.id} />
							<Button type="submit" variant="ghost" size="sm">Quitar</Button>
						</form>
					</div>
				{/each}
			</li>
		{/each}
	</ul>
	<p class="text-xs text-muted">
		Para sumarle otro rol o zona a alguien que ya está, mandale una invitación nueva a su email.
	</p>
</section>
