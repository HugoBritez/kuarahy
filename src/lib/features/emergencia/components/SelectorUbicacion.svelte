<script lang="ts">
	import { extraerCoordenadasMaps } from '#lib/shared/coordenadas.js';
	import { Input } from '#lib/ui/index.js';
	import { Check, Link2, LocateFixed, MapPin } from '@lucide/svelte';
	import MapaEmergencia from './MapaEmergencia.svelte';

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
		zonas: ZonaItem[];
		barrios: BarrioItem[];
		zonaK?: string;
		barrioId?: number | null;
		lat?: number | null;
		lng?: number | null;
		mapaUrl?: string;
	}

	let {
		zonas,
		barrios,
		zonaK = '',
		barrioId = null,
		lat = $bindable<number | null>(null),
		lng = $bindable<number | null>(null),
		mapaUrl = $bindable('')
	}: Props = $props();

	let modo = $state<'pin' | 'gps' | 'link'>('pin');
	let estadoGps = $state<string | null>(null);
	let cargandoGps = $state(false);
	let avisoLink = $state<string | null>(null);

	// Centra el selector cuando el usuario elige zona o barrio y aún no marcó pin.
	const pinVista = $derived(lat != null && lng != null ? { lat, lng } : null);

	function usarUbicacionCelular() {
		modo = 'gps';
		if (!('geolocation' in navigator)) {
			estadoGps = 'Este navegador no permite leer el GPS. Podés tocar el mapa o pegar un link de Maps.';
			return;
		}
		cargandoGps = true;
		estadoGps = 'Buscando señal GPS del celular…';
		navigator.geolocation.getCurrentPosition(
			(pos) => {
				cargandoGps = false;
				lat = Math.round(pos.coords.latitude * 1e6) / 1e6;
				lng = Math.round(pos.coords.longitude * 1e6) / 1e6;
				estadoGps = `Ubicación tomada (${lat.toFixed(5)}, ${lng.toFixed(5)}). Podés ajustar el pin en el mapa.`;
			},
			(err) => {
				cargandoGps = false;
				estadoGps =
					err.code === err.PERMISSION_DENIED
						? 'No diste permiso de ubicación. Activá el permiso o marcá el pin en el mapa.'
						: 'No pudimos obtener señal GPS ahora. Marcá el punto en el mapa o pegá un link de Maps.';
			},
			{ enableHighAccuracy: true, timeout: 10000 }
		);
	}

	function procesarLink(valor: string) {
		mapaUrl = valor;
		if (!valor.trim()) {
			avisoLink = null;
			return;
		}
		const coords = extraerCoordenadasMaps(valor);
		if (coords) {
			lat = coords.lat;
			lng = coords.lng;
			avisoLink = `Coordenadas detectadas en Paraguay (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}).`;
		} else {
			avisoLink =
				'Guardaremos el link tal cual. Si querés que aparezca en el mapa de inmediato, tocá también el punto en el mapa.';
		}
	}

	function centrarSegunZona(): { lat: number; lng: number } | null {
		if (barrioId != null) {
			const b = barrios.find((x) => x.id === barrioId);
			if (b?.lat != null && b?.lng != null) return { lat: b.lat, lng: b.lng };
		}
		if (zonaK) {
			const z = zonas.find((x) => x.k === zonaK);
			if (z?.lat != null && z?.lng != null) return { lat: z.lat, lng: z.lng };
		}
		return null;
	}
</script>

<div class="flex flex-col gap-2.5 rounded-2xl border border-border bg-background/60 p-3">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<span class="text-sm font-semibold text-navy">Ubicación en el mapa</span>
		{#if lat != null && lng != null}
			<button
				type="button"
				onclick={() => {
					lat = null;
					lng = null;
					estadoGps = null;
				}}
				class="cursor-pointer text-xs font-medium text-muted underline hover:text-foreground"
			>
				Quitar pin
			</button>
		{/if}
	</div>

	<!-- Tres métodos: Pin, GPS del celular o Link de Google Maps -->
	<div class="grid grid-cols-3 gap-1.5" role="group" aria-label="Cómo indicar la ubicación">
		<button
			type="button"
			onclick={() => {
				modo = 'pin';
				if (lat == null || lng == null) {
					const centro = centrarSegunZona();
					if (centro) {
						lat = centro.lat;
						lng = centro.lng;
					}
				}
			}}
			class="press flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors {modo ===
			'pin'
				? 'border-[#4c6393] bg-[#4c6393] text-white'
				: 'border-border bg-white text-foreground hover:bg-default/50'}"
		>
			<MapPin class="size-3.5 shrink-0" />
			<span>Pin en mapa</span>
		</button>

		<button
			type="button"
			onclick={usarUbicacionCelular}
			disabled={cargandoGps}
			class="press flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors {modo ===
			'gps'
				? 'border-[#4c6393] bg-[#4c6393] text-white'
				: 'border-border bg-white text-foreground hover:bg-default/50'}"
		>
			<LocateFixed class="size-3.5 shrink-0" />
			<span>{cargandoGps ? 'Buscando…' : 'Mi celular'}</span>
		</button>

		<button
			type="button"
			onclick={() => (modo = 'link')}
			class="press flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors {modo ===
			'link'
				? 'border-[#4c6393] bg-[#4c6393] text-white'
				: 'border-border bg-white text-foreground hover:bg-default/50'}"
		>
			<Link2 class="size-3.5 shrink-0" />
			<span>Link de Maps</span>
		</button>
	</div>

	{#if modo === 'link' || mapaUrl}
		<div class="flex flex-col gap-1">
			<Input
				name="mapaUrl"
				type="url"
				value={mapaUrl}
				oninput={(e) => procesarLink((e.currentTarget as HTMLInputElement).value)}
				placeholder="Pegá el link de Google Maps o coordenadas (-25.29, -57.63)"
			/>
			{#if avisoLink}
				<p class="text-xs text-muted">{avisoLink}</p>
			{/if}
		</div>
	{:else}
		<input type="hidden" name="mapaUrl" value={mapaUrl} />
	{/if}

	{#if estadoGps}
		<p class="rounded-xl bg-white px-3 py-2 text-xs text-foreground ring-1 ring-border">
			{estadoGps}
		</p>
	{/if}

	<MapaEmergencia
		{zonas}
		{barrios}
		lugares={[]}
		zonaSeleccionada={zonaK}
		barrioSeleccionado={barrioId}
		modoPin={true}
		pin={pinVista}
		alturaClase="h-56 sm:h-64"
		onPinChange={(coords) => {
			lat = coords.lat;
			lng = coords.lng;
		}}
	/>

	{#if lat != null && lng != null}
		<p class="inline-flex items-center gap-1.5 text-xs font-medium text-[#245336]">
			<Check class="size-3.5 shrink-0" />
			Coordenadas listas: {lat.toFixed(5)}, {lng.toFixed(5)}
		</p>
	{/if}

	<input type="hidden" name="lat" value={lat ?? ''} />
	<input type="hidden" name="lng" value={lng ?? ''} />
</div>
