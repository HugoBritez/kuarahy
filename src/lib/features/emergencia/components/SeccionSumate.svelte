<script lang="ts">
	import { ExternalLink, HandHeart, Users } from '@lucide/svelte';

	interface Props {
		grupos: {
			id: string;
			nombre: string;
			descripcion: string | null;
			fuente: string | null;
		}[];
		formularios: {
			id: string;
			nombre: string;
			descripcion: string | null;
			link: string;
			fuente: string | null;
		}[];
		onAbrirInscripcion: () => void;
	}

	let { grupos, formularios, onAbrirInscripcion }: Props = $props();

	let pestana = $state<'equipos' | 'formularios'>('equipos');
</script>

<section id="sumate" aria-labelledby="titulo-sumate" class="mx-auto w-full max-w-6xl px-4 py-3 sm:px-6">
	<div class="rounded-3xl border border-border bg-surface p-4 shadow-2xs sm:p-6">
		<div class="flex flex-wrap items-center justify-between gap-3">
			<div class="flex flex-col gap-2">
				<h2 id="titulo-sumate" class="text-overline tracking-[0.12em] text-[#376849] uppercase">
					Sumate
				</h2>

				<div class="flex flex-wrap items-center gap-2" role="tablist" aria-label="Formas de sumarte">
					<button
						type="button"
						role="tab"
						aria-selected={pestana === 'equipos'}
						onclick={() => (pestana = 'equipos')}
						class="press cursor-pointer rounded-full px-4 py-1.5 text-xs font-bold transition-colors sm:text-sm {pestana ===
						'equipos'
							? 'bg-[#4c6393] text-white shadow-2xs'
							: 'bg-[#e8ecf4] text-navy hover:bg-[#dce3f0]'}"
					>
						Equipos activos · {grupos.length}
					</button>

					<button
						type="button"
						role="tab"
						aria-selected={pestana === 'formularios'}
						onclick={() => (pestana = 'formularios')}
						class="press cursor-pointer rounded-full px-4 py-1.5 text-xs font-bold transition-colors sm:text-sm {pestana ===
						'formularios'
							? 'bg-[#4c6393] text-white shadow-2xs'
							: 'bg-[#e8ecf4] text-navy hover:bg-[#dce3f0]'}"
					>
						Formularios de organizaciones · {formularios.length}
					</button>
				</div>
			</div>

			<button
				type="button"
				onclick={onAbrirInscripcion}
				class="press inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full bg-[#376849] px-4 py-2 text-xs font-bold tracking-wider text-white uppercase shadow-2xs hover:bg-[#2c563b] focus-visible:focus-ring"
			>
				<HandHeart class="size-4 shrink-0" />
				Inscribirme en Kuarahy (12 áreas)
			</button>
		</div>

		{#if pestana === 'equipos'}
			<p class="mt-3 text-xs leading-relaxed text-muted sm:text-sm">
				Equipos que convocan manos, vehículos y rescatistas en Asunción y Central. Por seguridad no
				exponemos links abiertos a bots: anotate con tus datos mínimos y la coordinación de tu
				ciudad te suma al equipo correspondiente.
			</p>

			{#if grupos.length === 0}
				<p class="mt-4 rounded-2xl bg-background/70 p-4 text-sm text-muted">
					Usá el botón «Inscribirme en Kuarahy» para sumarte por ciudad y categoría de trabajo.
				</p>
			{:else}
				<div class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
					{#each grupos as g (g.id)}
						<article class="flex flex-col justify-between gap-3 rounded-2xl border border-border bg-white p-4">
							<div class="flex flex-col gap-1.5">
								<h3 class="text-sm leading-snug font-bold text-navy">{g.nombre}</h3>
								{#if g.descripcion}
									<p class="text-xs leading-relaxed text-foreground/85">{g.descripcion}</p>
								{/if}
							</div>

							<div class="flex flex-col gap-1.5">
								<button
									type="button"
									onclick={onAbrirInscripcion}
									class="press inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-full bg-[#376849] px-3.5 py-1.5 text-[11px] font-bold tracking-wider text-white uppercase hover:bg-[#2d573d]"
								>
									<Users class="size-3.5" />
									Sumarme al equipo
								</button>
								{#if g.fuente}
									<p class="text-[11px] text-muted">Fuente: {g.fuente}</p>
								{/if}
							</div>
						</article>
					{/each}
				</div>
			{/if}
		{:else}
			<p class="mt-3 text-xs leading-relaxed text-muted sm:text-sm">
				Organizaciones aliadas que además mantienen su propio formulario externo de voluntariado:
			</p>

			<div class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
				{#each formularios as f (f.id)}
					<article class="flex flex-col justify-between gap-3 rounded-2xl border border-border bg-white p-4">
						<div class="flex flex-col gap-1.5">
							<h3 class="text-sm leading-snug font-bold text-navy">{f.nombre}</h3>
							{#if f.descripcion}
								<p class="text-xs leading-relaxed text-foreground/85">{f.descripcion}</p>
							{/if}
						</div>

						<div class="flex flex-col gap-1.5">
							<a
								href={f.link}
								target="_blank"
								rel="noopener noreferrer"
								class="press inline-flex w-fit items-center gap-1.5 rounded-full bg-[#4c6393] px-3.5 py-1.5 text-[11px] font-bold tracking-wider text-white uppercase hover:bg-[#3f5480]"
							>
								Abrir formulario
								<ExternalLink class="size-3" />
							</a>
							{#if f.fuente}
								<p class="text-[11px] text-muted">Fuente: {f.fuente}</p>
							{/if}
						</div>
					</article>
				{/each}
			</div>
		{/if}
	</div>
</section>
