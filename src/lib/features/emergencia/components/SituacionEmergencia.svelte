<script lang="ts">
	import { formatoNumero, tiempoRelativo } from '#lib/shared/coordenadas.js';
	import { ShieldAlert } from '@lucide/svelte';

	interface Props {
		situacionOficial: {
			familias: number;
			refugios: number;
			fecha: string;
			fuente: string;
		} | null;
		lugaresActivos: number;
		lugaresUrgentes: number;
		totalOrganizaciones: number;
		totalGrupos: number;
		totalVoyAIr: number;
		generadoEn: string;
	}

	let {
		situacionOficial,
		lugaresActivos,
		lugaresUrgentes,
		totalOrganizaciones,
		totalGrupos,
		totalVoyAIr,
		generadoEn
	}: Props = $props();
</script>

<section aria-label="Situación y contactos" class="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
	<details>
		<summary class="cursor-pointer py-3 font-semibold">Cifras de la emergencia</summary>
		<div class="flex flex-col gap-2.5" aria-label="Cifras oficiales y resumen">
			{#if situacionOficial}
				<div class="rounded-2xl bg-[#4f6696] px-5 py-4 text-center text-white shadow-xs">
					<p class="text-3xl font-extrabold tracking-tight tabular-nums sm:text-4xl">
						{formatoNumero(situacionOficial.familias)}
					</p>
					<p class="mt-0.5 text-sm font-semibold text-white/95">
						familias evacuadas en refugios de Asunción
					</p>
					<p class="mt-1 text-xs text-white/80">
						{formatoNumero(situacionOficial.refugios)} refugios ·
						<a
							href="https://emergencia.asuncion.gov.py"
							target="_blank"
							rel="noopener noreferrer"
							class="underline underline-offset-2 hover:text-white"
						>
							{situacionOficial.fuente}
						</a>, {situacionOficial.fecha}
					</p>
				</div>
			{/if}

			<div class="grid grid-cols-2 gap-2.5">
				<div class="flex flex-col items-center justify-center rounded-2xl border border-border bg-surface px-3 py-3.5 text-center shadow-2xs">
					<span class="text-2xl font-extrabold text-[#4c6393] tabular-nums">
						{formatoNumero(lugaresActivos)}
					</span>
					<span class="mt-0.5 text-xs leading-snug text-muted">
						lugares que necesitan voluntarios
						{#if lugaresUrgentes > 0}
							· <strong class="font-semibold text-danger">{lugaresUrgentes} urgentes</strong>
						{/if}
					</span>
				</div>

				<div class="flex flex-col items-center justify-center rounded-2xl border border-border bg-surface px-3 py-3.5 text-center shadow-2xs">
					<span class="text-2xl font-extrabold text-[#4c6393] tabular-nums">
						{formatoNumero(totalOrganizaciones)}
					</span>
					<span class="mt-0.5 text-xs leading-snug text-muted">organizaciones sumando gente</span>
				</div>

				<div class="flex flex-col items-center justify-center rounded-2xl border border-border bg-surface px-3 py-3.5 text-center shadow-2xs">
					<span class="text-2xl font-extrabold text-[#4c6393] tabular-nums">
						{formatoNumero(totalGrupos)}
					</span>
					<span class="mt-0.5 text-xs leading-snug text-muted">equipos y canales activos</span>
				</div>

				<div class="flex flex-col items-center justify-center rounded-2xl border border-border bg-surface px-3 py-3.5 text-center shadow-2xs">
					<span class="text-2xl font-extrabold text-[#4c6393] tabular-nums">
						{formatoNumero(totalVoyAIr)}
					</span>
					<span class="mt-0.5 text-xs leading-snug text-muted">
						veces que alguien tocó «Voy a ir»
					</span>
				</div>
			</div>

			<p class="text-end text-[11px] text-muted">
				Actualizado {tiempoRelativo(generadoEn) || 'recién'}
			</p>
		</div>
	</details>

	<!-- Franja de teléfonos oficiales de emergencia -->
	<div
		aria-label="Teléfonos de emergencia"
		class="mt-5 flex flex-wrap items-center gap-2 border-t border-border/70 pt-4"
	>
		<span class="me-1 inline-flex items-center gap-1.5 text-xs font-semibold text-danger">
			<ShieldAlert class="size-4 shrink-0" />
			Riesgo de vida:
		</span>

		<a
			href="tel:132"
			class="pill-emergency inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs shadow-2xs focus-visible:focus-ring"
		>
			<strong class="font-extrabold text-danger tabular-nums">132</strong>
			<span class="font-medium text-foreground">Bomberos Voluntarios</span>
		</a>

		<a
			href="tel:911"
			class="pill-emergency inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs shadow-2xs focus-visible:focus-ring"
		>
			<strong class="font-extrabold text-danger tabular-nums">911</strong>
			<span class="font-medium text-foreground">Policía</span>
		</a>

		<span
			class="pill-emergency inline-flex min-h-9 flex-wrap items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs shadow-2xs"
		>
			<a href="tel:160" class="inline-flex items-center gap-1 hover:underline">
				<strong class="font-extrabold text-danger tabular-nums">160</strong>
				<span class="font-medium text-foreground">ANDE</span>
			</a>
			<span class="text-muted">·</span>
			<a
				href="https://wa.me/595962160160"
				target="_blank"
				rel="noopener noreferrer"
				class="text-muted underline decoration-border underline-offset-2 hover:text-foreground"
			>
				WhatsApp 0962 160 160
			</a>
		</span>

		<span
			class="pill-emergency inline-flex min-h-9 flex-wrap items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs shadow-2xs"
		>
			<strong class="font-extrabold text-danger">SEN</strong>
			<a href="tel:+595986111001" class="font-medium text-foreground hover:underline tabular-nums">
				(0986) 111-001
			</a>
			<span class="text-muted">·</span>
			<a href="tel:+595983235331" class="font-medium text-foreground hover:underline tabular-nums">
				(0983) 235-331
			</a>
		</span>
	</div>
</section>
