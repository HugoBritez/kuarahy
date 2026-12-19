<script lang="ts">
	import { fieldClass } from '#lib/ui/utils.js';
	import { CheckCircle2 } from '@lucide/svelte';

	interface Props {
		organizaciones: {
			id: string;
			nombre: string;
			tipoK: string;
			zonaK: string | null;
			barrioId: number | null;
			barrioOtro: string | null;
			queHacen: string | null;
			redes: string | null;
			verificado: boolean;
		}[];
		tiposOrganizacion: { k: string; nombre: string }[];
		nombreZona: Record<string, string>;
		nombreBarrio: Record<number, string>;
		onSumarOrg: () => void;
	}

	let { organizaciones, tiposOrganizacion, nombreZona, nombreBarrio, onSumarOrg }: Props =
		$props();

	let filtroTipo = $state('');

	const nombreTipo = $derived(Object.fromEntries(tiposOrganizacion.map((t) => [t.k, t.nombre])));
	const filtradas = $derived(
		filtroTipo ? organizaciones.filter((o) => o.tipoK === filtroTipo) : organizaciones
	);
</script>

<section aria-labelledby="titulo-orgs" class="flex flex-col gap-3 pt-4">
	<div class="flex flex-wrap items-end justify-between gap-3">
		<div>
			<h2 id="titulo-orgs" class="text-lg font-extrabold tracking-tight text-navy">
				Organizaciones que suman voluntarios ({filtradas.length})
			</h2>
			<p class="text-xs text-muted">
				Parroquias, grupos ciudadanos, ONGs y comisiones vecinales activas en la emergencia.
			</p>
		</div>

		<div class="flex flex-wrap items-center gap-2">
			<select
				aria-label="Filtrar por tipo de organización"
				bind:value={filtroTipo}
				class="{fieldClass} w-auto min-w-44 rounded-full bg-white text-xs"
			>
				<option value="">Todos los tipos ({organizaciones.length})</option>
				{#each tiposOrganizacion as t (t.k)}
					<option value={t.k}>{t.nombre}</option>
				{/each}
			</select>

			<button
				type="button"
				onclick={onSumarOrg}
				class="cursor-pointer rounded-full border border-[#4c6393] px-3.5 py-2 text-xs font-bold text-navy hover:bg-white"
			>
				+ Sumar organización
			</button>
		</div>
	</div>

	<div class="flex flex-col gap-2.5">
		{#each filtradas as org (org.id)}
			<article class="flex flex-col gap-1.5 rounded-2xl border border-border bg-surface p-4 shadow-2xs">
				<div class="flex flex-wrap items-center gap-1.5">
					<span class="rounded-full bg-[#e8ecf4] px-2.5 py-0.5 text-[11px] font-semibold text-navy">
						{nombreTipo[org.tipoK] ?? org.tipoK}
					</span>
					{#if org.verificado}
						<span
							class="inline-flex items-center gap-1 rounded-full bg-[#e3f2e8] px-2.5 py-0.5 text-[11px] font-semibold text-[#235335]"
						>
							<CheckCircle2 class="size-3" />
							Verificada
						</span>
					{/if}
				</div>

				<h3 class="text-base leading-snug font-bold text-navy">{org.nombre}</h3>

				{#if org.zonaK || org.barrioId != null || org.barrioOtro}
					<p class="text-xs font-medium text-muted">
						{[
							org.zonaK ? (nombreZona[org.zonaK] ?? org.zonaK) : null,
							org.barrioId != null ? nombreBarrio[org.barrioId] : org.barrioOtro
						]
							.filter(Boolean)
							.join(' · ')}
					</p>
				{/if}

				{#if org.queHacen}
					<p class="text-sm leading-relaxed text-foreground/90">{org.queHacen}</p>
				{/if}

				{#if org.redes}
					<p class="text-xs text-muted">{org.redes}</p>
				{/if}
			</article>
		{/each}
	</div>
</section>
