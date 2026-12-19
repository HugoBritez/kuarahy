<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { tiempoRelativo } from '#lib/shared/coordenadas.js';
	import { toast } from '#lib/ui/index.js';
	import { fieldClass } from '#lib/ui/utils.js';
	import { CheckCircle2, ExternalLink, EyeOff, Lock } from '@lucide/svelte';
	import type { DatosLugaresPanel } from '../panel-lugares.server';

	let { data }: { data: DatosLugaresPanel } = $props();

	const nombreZona = $derived(Object.fromEntries(data.zonasDisponibles.map((z) => [z.k, z.nombre])));

	function aplicarFiltro(cambios: Partial<{ zona: string; pendientes: boolean }>) {
		const params = new URLSearchParams();
		const z = cambios.zona ?? data.filtros.zona;
		const p = cambios.pendientes ?? data.filtros.pendientes;
		if (z) params.set('zona', z);
		if (p) params.set('pendientes', '1');
		const qs = params.toString();
		void goto(`/panel/lugares${qs ? `?${qs}` : ''}`, { replace: true, reset: false });
	}
</script>

<div>
	<h1 class="text-2xl font-extrabold tracking-tight text-navy">Lugares públicos y canales</h1>
	<p class="text-xs text-muted sm:text-sm">
		Verificá o cerrá puntos comunitarios dentro de tus zonas asignadas. Los contactos privados solo
		se muestran si tu rol tiene permiso.
	</p>
</div>

<div class="flex flex-wrap items-center gap-3">
	<select
		aria-label="Filtrar por zona"
		value={data.filtros.zona}
		onchange={(e) => aplicarFiltro({ zona: e.currentTarget.value })}
		class="{fieldClass} w-auto min-w-56 rounded-full bg-surface"
	>
		<option value="">Todas mis zonas ({data.zonasDisponibles.length})</option>
		{#each data.zonasDisponibles as z (z.k)}
			<option value={z.k}>{z.nombre} ({z.grupo})</option>
		{/each}
	</select>

	<label class="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-navy select-none">
		<input
			type="checkbox"
			checked={data.filtros.pendientes}
			onchange={(e) => aplicarFiltro({ pendientes: e.currentTarget.checked })}
			class="size-4 accent-[#4c6393] rounded-xs"
		/>
		Solo pendientes de verificar
	</label>
</div>

<section class="flex flex-col gap-2.5">
	{#each data.lugares as l (l.id)}
		<article
			class="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4 shadow-2xs {l.oculto
				? 'opacity-55'
				: ''}"
		>
			<div class="flex flex-wrap items-center justify-between gap-2">
				<div class="flex flex-wrap items-center gap-1.5">
					<span class="rounded-full bg-[#e7edf8] px-2.5 py-0.5 text-xs font-semibold text-[#263f6b]">
						{data.tiposTarea[l.tipoK] ?? l.tipoK}
					</span>

					{#if l.verificado}
						<span
							class="inline-flex items-center gap-1 rounded-full bg-[#e3f2e8] px-2.5 py-0.5 text-xs font-bold text-[#235335]"
						>
							<CheckCircle2 class="size-3.5" />
							Verificado
						</span>
					{:else}
						<span class="rounded-full bg-[#f8ebd4] px-2.5 py-0.5 text-xs font-bold text-[#84450c]">
							Sin verificar
						</span>
					{/if}

					{#if l.estado === 'cerrado'}
						<span class="rounded-full bg-default px-2.5 py-0.5 text-xs font-semibold text-muted">
							Cerrado
						</span>
					{/if}

					{#if l.oculto}
						<span
							class="inline-flex items-center gap-1 rounded-full bg-danger-soft px-2.5 py-0.5 text-xs font-bold text-danger"
						>
							<EyeOff class="size-3" />
							Oculto
						</span>
					{/if}
				</div>

				<span class="text-xs text-muted">{tiempoRelativo(l.actualizado)}</span>
			</div>

			<h2 class="text-base font-bold text-navy">{l.nombre}</h2>

			<p class="text-xs text-muted">
				{[l.zonaK ? (nombreZona[l.zonaK] ?? l.zonaK) : 'Sin zona', l.direccion, l.horario]
					.filter(Boolean)
					.join(' · ')}
			</p>

			{#if l.queNecesitan}
				<p class="text-sm text-foreground/90">{l.queNecesitan}</p>
			{/if}

			<div class="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
				{#if l.quienes}<span><strong>Lo lleva:</strong> {l.quienes}</span>{/if}
				{#if l.fuente}<span><strong>Fuente:</strong> {l.fuente}</span>{/if}
			</div>

			{#if l.puedeContacto}
				<p class="rounded-xl bg-background px-3 py-2 text-xs">
					<strong class="text-navy">Contacto privado:</strong>
					<span class="text-foreground"> {l.contacto || 'Sin contacto cargado'}</span>
				</p>
			{:else}
				<p class="inline-flex items-center gap-1 text-xs text-muted">
					<Lock class="size-3.5" />
					Contacto reservado a coordinadores con permiso de contactos.
				</p>
			{/if}

			{#if l.puedeEditar}
				<div class="flex flex-wrap items-center gap-2 pt-1">
					<form
						method="POST"
						action="?/moderar"
						use:enhance={() => {
							return async ({ update, result }) => {
								await update();
								if (result.type === 'success') toast.success('Lugar actualizado.');
							};
						}}
					>
						<input type="hidden" name="id" value={l.id} />
						<input type="hidden" name="operacion" value="verificar" />
						<button
							type="submit"
							class="cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-bold {l.verificado
								? 'border border-border bg-white text-muted hover:text-foreground'
								: 'bg-[#376849] text-white hover:bg-[#2c563b]'}"
						>
							{l.verificado ? 'Quitar verificado' : 'Marcar Verificado'}
						</button>
					</form>

					<form
						method="POST"
						action="?/moderar"
						use:enhance={() => {
							return async ({ update, result }) => {
								await update();
								if (result.type === 'success') toast.success('Estado del lugar actualizado.');
							};
						}}
					>
						<input type="hidden" name="id" value={l.id} />
						<input type="hidden" name="operacion" value="estado" />
						<button
							type="submit"
							class="cursor-pointer rounded-full border border-[#4c6393] px-3.5 py-1.5 text-xs font-bold text-navy hover:bg-background"
						>
							{l.estado === 'activo' ? 'Marcar como Terminó' : 'Reabrir lugar'}
						</button>
					</form>

					<form
						method="POST"
						action="?/moderar"
						use:enhance={() => {
							return async ({ update, result }) => {
								await update();
								if (result.type === 'success') toast.success('Visibilidad actualizada.');
							};
						}}
					>
						<input type="hidden" name="id" value={l.id} />
						<input type="hidden" name="operacion" value="ocultar" />
						<button
							type="submit"
							class="cursor-pointer px-2 py-1 text-xs font-medium text-danger underline"
						>
							{l.oculto ? 'Volver a mostrar' : 'Ocultar por spam/error'}
						</button>
					</form>
				</div>
			{/if}
		</article>
	{/each}
</section>

{#if data.puedeGrupos && data.grupos.length > 0}
	<section class="flex flex-col gap-2.5 border-t border-border pt-6">
		<div>
			<h2 class="text-lg font-extrabold text-navy">Enlaces internos de grupos de WhatsApp</h2>
			<p class="text-xs text-muted">
				Solo visibles para coordinadores con permiso <code>grupos.editar</code> para derivar
				voluntarios anotados.
			</p>
		</div>

		<div class="grid gap-2.5 sm:grid-cols-2">
			{#each data.grupos as g (g.id)}
				<div class="flex flex-col justify-between gap-2 rounded-2xl border border-border bg-surface p-4 text-xs">
					<div>
						<p class="text-sm font-bold text-navy">{g.nombre}</p>
						{#if g.descripcion}<p class="mt-0.5 text-muted">{g.descripcion}</p>{/if}
					</div>
					<a
						href={g.link}
						target="_blank"
						rel="noopener noreferrer"
						class="inline-flex w-fit items-center gap-1 font-bold text-[#376849] underline"
					>
						Abrir invitación de grupo
						<ExternalLink class="size-3" />
					</a>
				</div>
			{/each}
		</div>
	</section>
{/if}
