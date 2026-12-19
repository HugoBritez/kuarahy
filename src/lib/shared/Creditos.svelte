<script lang="ts">
	import { ArrowUpRight } from '@lucide/svelte';
</script>

<footer class="border-t border-border bg-surface/70 px-4 py-6 text-xs text-muted sm:px-6">
	<div class="mx-auto flex max-w-6xl flex-col gap-2.5">
		<p class="leading-relaxed">
			<strong class="font-semibold text-navy">Kuarahy</strong> nació como iniciativa abierta de la
			<a
				class="font-medium text-navy underline underline-offset-2"
				href="https://www.accioncatolicapy.com"
				target="_blank"
				rel="noopener noreferrer">Acción Católica del Paraguay</a
			>
			a partir de la página Emergencia nacional, impulsada junto a
			<strong class="font-medium text-foreground">Levantamos Paraguay S.O.S.</strong>
		</p>
		<p class="leading-relaxed">
			Cartografía base y límites de barrios de Asunción: © colaboradores de
			<a
				class="underline underline-offset-2"
				href="https://www.openstreetmap.org/copyright"
				target="_blank"
				rel="noopener noreferrer">OpenStreetMap</a
			>
			(licencia ODbL) y mosaicos ©
			<a
				class="underline underline-offset-2"
				href="https://carto.com/attributions"
				target="_blank"
				rel="noopener noreferrer">CARTO</a
			>. Datos de refugios oficiales: matriz de refugios de la
			<a
				class="underline underline-offset-2"
				href="https://emergencia.asuncion.gov.py"
				target="_blank"
				rel="noopener noreferrer">Municipalidad de Asunción</a
			>.
			<a class="ms-1 font-medium text-navy underline underline-offset-2" href="/panel">
				Acceso coordinación
			</a>
		</p>
		<p class="text-[11px] text-muted/90">
			Ante riesgo de vida inmediato, llamá siempre primero al
			<a class="font-semibold text-danger underline" href="tel:132">132</a> (Bomberos Voluntarios) o al
			<a class="font-semibold text-danger underline" href="tel:911">911</a> (Policía Nacional).
		</p>
		<section aria-label="Desarrollo" class="mt-2 border-t border-border pt-2">
			<a
				href="https://sauxstudio.com"
				target="_blank"
				rel="noopener noreferrer"
				class="flex min-h-11 items-center justify-between gap-2 text-sm text-navy hover:underline focus-visible:focus-ring"
			>
				<span>Desarrollado por <strong class="font-semibold">Saux</strong></span>
				<ArrowUpRight class="size-5 shrink-0" aria-hidden="true" />
				<span class="sr-only">Se abre en otra pestaña</span>
			</a>
		</section>
	</div>
</footer>
