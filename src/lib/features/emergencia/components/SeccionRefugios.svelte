<script lang="ts">
	import { formatoNumero } from '#lib/shared/coordenadas.js';
	import { ChevronRight, ExternalLink } from '@lucide/svelte';

	interface RefugioItem {
		id: string;
		nombre: string;
		grupo: string;
		sector: string | null;
		propietario: string | null;
		familias: number | null;
		mapaUrl: string | null;
	}

	let { refugios }: { refugios: RefugioItem[] } = $props();

	const ETIQUETAS_GRUPO: Record<string, string> = {
		NORTE: 'Norte',
		CHACARITA: 'Centro y Chacarita',
		SUR: 'Sur',
		OTRO: 'Resto de Asunción'
	};

	const ORDEN = ['NORTE', 'CHACARITA', 'SUR', 'OTRO'];

	const grupos = $derived.by(() => {
		return ORDEN.map((clave) => {
			const items = refugios.filter((r) => r.grupo === clave);
			const familias = items.reduce((acc, r) => acc + (r.familias ?? 0), 0);
			return {
				clave,
				etiqueta: ETIQUETAS_GRUPO[clave] ?? clave,
				items,
				familias
			};
		}).filter((g) => g.items.length > 0);
	});

	const totalFamilias = $derived(refugios.reduce((acc, r) => acc + (r.familias ?? 0), 0));
</script>

{#if refugios.length > 0}
	<section aria-labelledby="titulo-refugios" class="flex flex-col gap-3 border-t border-border pt-6">
		<div>
			<h2 id="titulo-refugios" class="text-lg font-extrabold tracking-tight text-navy">
				Refugios oficiales de la Municipalidad
			</h2>
			<p class="mt-1 text-xs leading-relaxed text-muted">
				{formatoNumero(refugios.length)} refugios · unas {formatoNumero(totalFamilias)} familias de capacidad
				prevista en la matriz municipal.
				<a
					href="https://emergencia.asuncion.gov.py"
					target="_blank"
					rel="noopener noreferrer"
					class="underline underline-offset-2 hover:text-navy"
				>
					Portal municipal de emergencia
				</a>
			</p>
		</div>

		<div class="flex flex-col gap-2">
			{#each grupos as g (g.clave)}
				<details class="group rounded-2xl border border-border bg-surface shadow-2xs">
					<summary
						class="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 text-sm select-none"
					>
						<span class="inline-flex items-center gap-2">
							<ChevronRight
								class="size-4 shrink-0 text-navy transition-transform duration-200 group-open:rotate-90"
							/>
							<strong class="font-bold text-navy">{g.etiqueta}</strong>
							<span class="text-muted">
								· {g.items.length} refugios · {formatoNumero(g.familias)} familias
							</span>
						</span>
					</summary>

					<ul class="flex flex-col divide-y divide-border border-t border-border px-4 py-1 text-xs">
						{#each g.items as r (r.id)}
							<li class="flex flex-wrap items-center justify-between gap-2 py-2.5">
								<div class="min-w-0">
									<p class="font-semibold text-foreground">{r.nombre}</p>
									<p class="text-muted">
										{[
											r.sector,
											r.propietario,
											r.familias ? `Capacidad: ${formatoNumero(r.familias)} fam.` : null
										]
											.filter(Boolean)
											.join(' · ')}
									</p>
								</div>
								{#if r.mapaUrl}
									<a
										href={r.mapaUrl}
										target="_blank"
										rel="noopener noreferrer"
										class="inline-flex items-center gap-1 font-medium text-[#4c6393] underline"
									>
										Mapa
										<ExternalLink class="size-3" />
									</a>
								{/if}
							</li>
						{/each}
					</ul>
				</details>
			{/each}
		</div>
	</section>
{/if}

<section aria-labelledby="titulo-antes-de-ir" class="flex flex-col gap-2.5 border-t border-border pt-6">
	<h2 id="titulo-antes-de-ir" class="text-lg font-extrabold tracking-tight text-navy">
		Antes de ir
	</h2>
	<ul class="list-disc space-y-1.5 ps-5 text-xs leading-relaxed text-foreground/90 sm:text-sm">
		<li>
			Lo que ves acá lo cargan voluntarios y organizaciones. Los puntos con
			<span class="rounded-full bg-[#e3f2e8] px-2 py-0.5 text-xs font-semibold text-[#235335]">
				Verificado
			</span>
			los confirmó coordinación.
		</li>
		<li>
			Llevá agua potable, calzado cerrado y guantes. Si vas por primera vez, sumate en equipo.
		</li>
		<li>
			Si algo cambió (ya tienen gente suficiente, terminó o cambió el horario), tocá
			<strong class="font-semibold text-navy">Contar novedad</strong> en ese lugar.
		</li>
		<li>
			No publiques números de cédula, cuentas bancarias personales, direcciones de casas
			particulares ni fotos de personas damnificadas.
		</li>
	</ul>
</section>
