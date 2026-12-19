<script lang="ts">
	import type { LugarPublico } from '../emergencia.server';
	import { colorPinTarea } from '#lib/shared/coordenadas.js';
	import { Layers, LocateFixed, Minus, Plus } from '@lucide/svelte';

	interface BarrioMapa {
		id: number;
		nombre: string;
		zonaK: string;
		lat: number | null;
		lng: number | null;
		poligono: string | null;
	}

	interface ZonaMapa {
		k: string;
		nombre: string;
		grupo: string;
		lat: number | null;
		lng: number | null;
		zoom: number | null;
	}

	interface RefugioMapa {
		id: string;
		nombre: string;
		grupo: string;
		familias: number | null;
		lat: number | null;
		lng: number | null;
	}

	interface Props {
		zonas: ZonaMapa[];
		barrios: BarrioMapa[];
		lugares: LugarPublico[];
		refugios?: RefugioMapa[];
		zonaSeleccionada?: string;
		barrioSeleccionado?: number | null;
		mostrarRefugios?: boolean;
		/** Si está activo, tocar el mapa coloca o mueve `pin` en vez de filtrar. */
		radioKm?: number;
		sinConexion?: boolean;
		modoPin?: boolean;
		pin?: { lat: number; lng: number } | null;
		lugarActivoId?: string | null;
		alturaClase?: string;
		onSelectBarrio?: (barrio: BarrioMapa) => void;
		onSelectZona?: (zonaK: string) => void;
		onSelectLugar?: (lugar: LugarPublico) => void;
		onToggleRefugios?: (mostrar: boolean) => void;
		onPinChange?: (coords: { lat: number; lng: number }) => void;
	}

	let {
		zonas,
		barrios,
		lugares,
		refugios = [],
		zonaSeleccionada = '',
		barrioSeleccionado = null,
		mostrarRefugios = $bindable(false),
		radioKm,
		sinConexion = false,
		modoPin = false,
		pin = null,
		lugarActivoId = null,
		alturaClase = 'h-[440px] sm:h-[540px]',
		onSelectBarrio,
		onSelectZona,
		onSelectLugar,
		onToggleRefugios,
		onPinChange
	}: Props = $props();

	const TILE = 256;
	const MIN_ZOOM = $derived(radioKm == null ? 10 : 3);
	const MAX_ZOOM = 17;

	let contenedor = $state<HTMLDivElement | null>(null);
	let ancho = $state(600);
	let alto = $state(480);

	let centerLat = $state(-25.305);
	let centerLng = $state(-57.585);
	let zoom = $state(12);

	let arrastrando = $state(false);
	let movioEnArrastre = false;
	let inicioPointer = { x: 0, y: 0, cx: 0, cy: 0 };
	let tilesFallidos = $state<Record<string, true>>({});
	let tooltip = $state<{ texto: string; x: number; y: number } | null>(null);

	function escala(z: number) {
		return TILE * Math.pow(2, z);
	}

	function proyectarX(lng: number, z: number) {
		return ((lng + 180) / 360) * escala(z);
	}

	function proyectarY(lat: number, z: number) {
		const rad = (Math.max(-85, Math.min(85, lat)) * Math.PI) / 180;
		return ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * escala(z);
	}

	function desproyectarLng(px: number, z: number) {
		return (px / escala(z)) * 360 - 180;
	}

	function desproyectarLat(py: number, z: number) {
		const n = Math.PI - (2 * Math.PI * py) / escala(z);
		return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
	}

	const cx = $derived(proyectarX(centerLng, zoom));
	const cy = $derived(proyectarY(centerLat, zoom));

	function aPantalla(lat: number, lng: number) {
		return {
			x: proyectarX(lng, zoom) - cx + ancho / 2,
			y: proyectarY(lat, zoom) - cy + alto / 2
		};
	}

	$effect(() => {
		if (!contenedor) return;
		const ro = new ResizeObserver((entries) => {
			const rect = entries[0]?.contentRect;
			if (rect && rect.width > 0 && rect.height > 0) {
				ancho = rect.width;
				alto = rect.height;
			}
		});
		ro.observe(contenedor);
		return () => ro.disconnect();
	});

	$effect(() => {
		if (modoPin && radioKm != null) {
			const referencia = pin ?? zonas.find(z => z.k === zonaSeleccionada);
			centerLat = referencia?.lat ?? -25.305;
			centerLng = referencia?.lng ?? -57.585;
			const kmMundo = 40075 * Math.cos(centerLat * Math.PI / 180);
			zoom = pin && radioKm > 0
				? Math.max(3, Math.min(MAX_ZOOM, Math.floor(Math.log2(Math.min(ancho, alto) * kmMundo / (2.3 * TILE * radioKm)))))
				: 12;
			return;
		}
		if (modoPin && pin) {
			centerLat = pin.lat;
			centerLng = pin.lng;
			if (zoom < 14) zoom = 15;
		}
	});

	$effect(() => {
		if (modoPin) return;
		if (barrioSeleccionado !== null) {
			const b = barrios.find((x) => x.id === barrioSeleccionado);
			if (b?.lat != null && b?.lng != null) {
				centerLat = b.lat;
				centerLng = b.lng;
				zoom = 14;
				return;
			}
		}
		if (zonaSeleccionada === '__asuncion__') {
			centerLat = -25.292;
			centerLng = -57.608;
			zoom = 13;
			return;
		}
		if (zonaSeleccionada === '__central__') {
			centerLat = -25.33;
			centerLng = -57.52;
			zoom = 11;
			return;
		}
		if (zonaSeleccionada) {
			const z = zonas.find((x) => x.k === zonaSeleccionada);
			if (z?.lat != null && z?.lng != null) {
				centerLat = z.lat;
				centerLng = z.lng;
				zoom = z.zoom ?? 13;
				return;
			}
		}
		centerLat = -25.305;
		centerLng = -57.585;
		zoom = 12;
	});

	// Mosaicos oficiales de OpenStreetMap (0 API keys, 0 marcas de agua) con filtro monocromo arquitectónico.
	$effect(() => {
		if (!sinConexion) tilesFallidos = {};
	});

	const mosaicos = $derived.by(() => {
		if (sinConexion) return [];
		const maxIndice = Math.pow(2, zoom);
		const minTx = Math.floor((cx - ancho / 2) / TILE);
		const maxTx = Math.floor((cx + ancho / 2) / TILE);
		const minTy = Math.floor((cy - alto / 2) / TILE);
		const maxTy = Math.floor((cy + alto / 2) / TILE);
		const lista: { key: string; url: string; left: number; top: number }[] = [];

		for (let tx = minTx; tx <= maxTx; tx++) {
			for (let ty = minTy; ty <= maxTy; ty++) {
				if (ty < 0 || ty >= maxIndice) continue;
				const normTx = ((tx % maxIndice) + maxIndice) % maxIndice;
				const key = `${zoom}/${normTx}/${ty}`;
				if (tilesFallidos[key]) continue;
				lista.push({
					key,
					url: `https://tile.openstreetmap.org/${zoom}/${normTx}/${ty}.png`,
					left: Math.round(tx * TILE - cx + ancho / 2),
					top: Math.round(ty * TILE - cy + alto / 2)
				});
			}
		}
		return lista;
	});

	const poligonosBarrios = $derived.by(() => {
		return barrios.flatMap((b) => {
			if (!b.poligono) return [];
			try {
				const anillos = JSON.parse(b.poligono) as [number, number][][];
				if (!Array.isArray(anillos)) return [];
				return [{ barrio: b, anillos }];
			} catch {
				return [];
			}
		});
	});

	const conteoPorBarrio = $derived.by(() => {
		const mapa = new Map<number, { total: number; urgente: boolean }>();
		for (const l of lugares) {
			if (l.barrioId == null) continue;
			const actual = mapa.get(l.barrioId) ?? { total: 0, urgente: false };
			actual.total += 1;
			if (l.tipoK === 'rescate') actual.urgente = true;
			mapa.set(l.barrioId, actual);
		}
		return mapa;
	});

	const conteoPorZonaCentral = $derived.by(() => {
		const mapa = new Map<string, { total: number; urgente: boolean }>();
		for (const l of lugares) {
			if (!l.zonaK) continue;
			const actual = mapa.get(l.zonaK) ?? { total: 0, urgente: false };
			actual.total += 1;
			if (l.tipoK === 'rescate') actual.urgente = true;
			mapa.set(l.zonaK, actual);
		}
		return mapa;
	});

	function pathDeAnillos(anillos: [number, number][][]): string {
		let d = '';
		for (const anillo of anillos) {
			for (let i = 0; i < anillo.length; i++) {
				const pt = anillo[i];
				if (!pt) continue;
				const p = aPantalla(pt[0], pt[1]);
				d += `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`;
			}
			d += 'Z';
		}
		return d;
	}

	function cambiarZoom(delta: number) {
		zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom + delta));
	}

	function irAMiUbicacion() {
		if (!('geolocation' in navigator)) return;
		navigator.geolocation.getCurrentPosition(
			(pos) => {
				const lat = Math.round(pos.coords.latitude * 1e6) / 1e6;
				const lng = Math.round(pos.coords.longitude * 1e6) / 1e6;
				centerLat = lat;
				centerLng = lng;
				zoom = 15;
				if (modoPin) onPinChange?.({ lat, lng });
			},
			() => {},
			{ enableHighAccuracy: true, timeout: 8000 }
		);
	}

	function onPointerDown(e: PointerEvent) {
		if (e.button !== 0 && e.pointerType === 'mouse') return;
		if ((e.target as Element | null)?.closest('[data-map-control]')) return;
		arrastrando = true;
		movioEnArrastre = false;
		inicioPointer = { x: e.clientX, y: e.clientY, cx, cy };
		// Mantener el destino del toque para que el clic llegue al barrio o al punto.
		(e.target as Element).setPointerCapture(e.pointerId);
	}

	function onPointerMove(e: PointerEvent) {
		if (!arrastrando) return;
		const dx = e.clientX - inicioPointer.x;
		const dy = e.clientY - inicioPointer.y;
		if (Math.abs(dx) > 4 || Math.abs(dy) > 4) movioEnArrastre = true;
		const nuevoCx = inicioPointer.cx - dx;
		const nuevoCy = inicioPointer.cy - dy;
		centerLng = desproyectarLng(nuevoCx, zoom);
		centerLat = desproyectarLat(nuevoCy, zoom);
	}

	function onPointerUp(e: PointerEvent) {
		if (!arrastrando) return;
		arrastrando = false;
		if (!movioEnArrastre && modoPin && contenedor) {
			const rect = contenedor.getBoundingClientRect();
			const px = cx - ancho / 2 + (e.clientX - rect.left);
			const py = cy - alto / 2 + (e.clientY - rect.top);
			const lat = Math.round(desproyectarLat(py, zoom) * 1e6) / 1e6;
			const lng = Math.round(desproyectarLng(px, zoom) * 1e6) / 1e6;
			onPinChange?.({ lat, lng });
		}
	}

	function onWheel(e: WheelEvent) {
		if (!e.ctrlKey && !modoPin) return;
		e.preventDefault();
		cambiarZoom(e.deltaY < 0 ? 1 : -1);
	}
</script>

<div class="flex flex-col gap-2 {modoPin ? '' : 'h-full'}">
	<div
		bind:this={contenedor}
		data-no-drag
		role="application"
		aria-label={modoPin
			? 'Mapa para marcar ubicación: tocá donde queda el lugar'
			: 'Mapa interactivo de Asunción y Central'}
		class="relative w-full overflow-hidden rounded-field bg-[#ededeb] shadow-surface select-none touch-none {alturaClase} {modoPin
			? 'cursor-crosshair'
			: arrastrando
				? 'cursor-grabbing'
				: 'cursor-grab'}"
		onpointerdown={onPointerDown}
		onpointermove={onPointerMove}
		onpointerup={onPointerUp}
		onpointercancel={() => (arrastrando = false)}
		onwheel={onWheel}
	>
		<!-- Capa base OSM monocroma: sin API keys ni marcas de agua -->
		<div
			class="pointer-events-none absolute inset-0 grayscale contrast-[0.93] brightness-[1.04] opacity-88"
			aria-hidden="true"
		>
			{#each mosaicos as tile (tile.key)}
				<img
					src={tile.url}
					alt=""
					loading="lazy"
					decoding="async"
					width="256"
					height="256"
					class="absolute max-w-none select-none"
					style="left: {tile.left}px; top: {tile.top}px; width: 256px; height: 256px;"
					onerror={() => {
						tilesFallidos = { ...tilesFallidos, [tile.key]: true };
					}}
				/>
			{/each}
		</div>

		<!-- Capa vectorial SVG: barrios, ciudades, refugios y pines -->
		<svg
			class="absolute inset-0 h-full w-full"
			viewBox="0 0 {ancho} {alto}"
			aria-label="Capas geográficas"
		>
			{#each poligonosBarrios as item (item.barrio.id)}
				{@const info = conteoPorBarrio.get(item.barrio.id)}
				{@const activo = barrioSeleccionado === item.barrio.id}
				<!-- svelte-ignore a11y_click_events_have_key_events -->
				<!-- svelte-ignore a11y_no_static_element_interactions -->
				<path
					d={pathDeAnillos(item.anillos)}
					fill={activo
						? 'rgba(24, 24, 27, 0.22)'
						: info?.urgente
							? 'rgba(220, 38, 38, 0.08)'
							: info
								? 'rgba(24, 24, 27, 0.08)'
								: 'rgba(24, 24, 27, 0.015)'}
					stroke={info?.urgente ? '#dc2626' : activo ? '#18181b' : 'rgba(24, 24, 27, 0.28)'}
					stroke-width={activo ? 2 : info?.urgente ? 1.6 : 0.85}
					class={modoPin ? 'pointer-events-none' : 'cursor-pointer transition-colors hover:fill-black/15'}
					onclick={(ev) => {
						if (modoPin || movioEnArrastre) return;
						ev.stopPropagation();
						onSelectBarrio?.(item.barrio);
					}}
					onpointerenter={(ev) => {
						if (modoPin) return;
						const rect = contenedor?.getBoundingClientRect();
						if (!rect) return;
						tooltip = {
							texto: `${item.barrio.nombre}${info ? ` · ${info.total}` : ''}`,
							x: ev.clientX - rect.left,
							y: ev.clientY - rect.top
						};
					}}
					onpointerleave={() => (tooltip = null)}
				/>
			{/each}

			{#if sinConexion && !modoPin}
				{#each barrios as barrio (barrio.id)}
					{#if barrio.lat != null && barrio.lng != null && (zoom >= 14 || barrio.id === barrioSeleccionado || conteoPorBarrio.has(barrio.id))}
						{@const pos = aPantalla(barrio.lat, barrio.lng)}
						<text x={pos.x} y={pos.y + 22} text-anchor="middle" class="pointer-events-none" font-size="11" stroke="white" stroke-width="3" paint-order="stroke">{barrio.nombre}</text>
					{/if}
				{/each}
			{/if}

			{#if mostrarRefugios && !modoPin}
				{#each refugios as r (r.id)}
					{#if r.lat != null && r.lng != null}
						{@const pos = aPantalla(r.lat, r.lng)}
						{#if pos.x >= -20 && pos.x <= ancho + 20 && pos.y >= -20 && pos.y <= alto + 20}
							<g
								transform="translate({pos.x.toFixed(1)}, {pos.y.toFixed(1)})"
								class="cursor-pointer"
								role="button"
								tabindex="-1"
								aria-label="Refugio oficial {r.nombre}"
								onpointerenter={() => {
									tooltip = {
										texto: `Refugio: ${r.nombre}${r.familias ? ` (${r.familias} fam.)` : ''}`,
										x: pos.x,
										y: pos.y
									};
								}}
								onpointerleave={() => (tooltip = null)}
							>
								<rect
									x="-5"
									y="-5"
									width="10"
									height="10"
									rx="2.5"
									fill="#ffffff"
									stroke="#52525b"
									stroke-width="1.75"
								/>
							</g>
						{/if}
					{/if}
				{/each}
			{/if}

			{#if !modoPin}
				{#each zonas as z (z.k)}
					{#if z.grupo === 'Central' && z.lat != null && z.lng != null}
						{@const info = conteoPorZonaCentral.get(z.k)}
						{@const pos = aPantalla(z.lat, z.lng)}
						{@const seleccionada = zonaSeleccionada === z.k}
						{#if (info && info.total > 0) || seleccionada || zoom >= 12}
							<!-- svelte-ignore a11y_click_events_have_key_events -->
							<g
								transform="translate({pos.x.toFixed(1)}, {pos.y.toFixed(1)})"
								class="cursor-pointer"
								role="button"
								tabindex="0"
								aria-label="{z.nombre}: {info?.total ?? 0} lugares"
								onclick={(ev) => {
									if (movioEnArrastre) return;
									ev.stopPropagation();
									onSelectZona?.(z.k);
								}}
								onpointerenter={() => {
									tooltip = {
										texto: `${z.nombre} · ${info?.total ?? 0} lugares`,
										x: pos.x,
										y: pos.y
									};
								}}
								onpointerleave={() => (tooltip = null)}
							>
								<circle
									r={info?.total ? 13.5 : 7}
									fill={seleccionada ? '#18181b' : info?.total ? '#27272a' : '#71717a'}
									stroke={info?.urgente ? '#dc2626' : '#ffffff'}
									stroke-width={info?.urgente ? 2.5 : 2}
								/>
								{#if info?.total}
									<text
										text-anchor="middle"
										dominant-baseline="central"
										fill="#ffffff"
										font-size="10.5"
										font-weight="600"
									>
										{info.total}
									</text>
								{/if}
							</g>
						{/if}
					{/if}
				{/each}

				{#each lugares as l (l.id)}
					{@const b = l.barrioId != null ? barrios.find((x) => x.id === l.barrioId) : null}
					{@const z = l.zonaK ? zonas.find((x) => x.k === l.zonaK) : null}
					{@const lat = l.lat ?? b?.lat ?? null}
					{@const lng = l.lng ?? b?.lng ?? null}
					{#if lat != null && lng != null && (l.lat != null || z?.grupo === 'Asunción')}
						{@const pos = aPantalla(lat, lng)}
						{@const urgente = l.tipoK === 'rescate'}
						{@const seleccionado = lugarActivoId === l.id}
						{#if pos.x >= -24 && pos.x <= ancho + 24 && pos.y >= -24 && pos.y <= alto + 24}
							<!-- svelte-ignore a11y_click_events_have_key_events -->
							<g
								transform="translate({pos.x.toFixed(1)}, {pos.y.toFixed(1)})"
								class="cursor-pointer"
								role="button"
								tabindex="0"
								aria-label="Ver lugar: {l.nombre}"
								onclick={(ev) => {
									if (movioEnArrastre) return;
									ev.stopPropagation();
									onSelectLugar?.(l);
								}}
								onpointerenter={() => {
									tooltip = { texto: l.nombre, x: pos.x, y: pos.y };
								}}
								onpointerleave={() => (tooltip = null)}
							>
								{#if urgente}
									<circle r="13" fill="rgba(220, 38, 38, 0.16)" stroke="#dc2626" stroke-width="1.5" />
								{:else if seleccionado}
									<circle r="13" fill="rgba(24, 24, 27, 0.14)" stroke="#18181b" stroke-width="1.5" />
								{/if}
								<circle
									r={seleccionado ? 8.5 : 7}
									fill={colorPinTarea(l.tipoK)}
									stroke="#ffffff"
									stroke-width="2"
								/>
							</g>
						{/if}
					{/if}
				{/each}
			{/if}

			{#if modoPin && pin}
				{@const pos = aPantalla(pin.lat, pin.lng)}
				<g transform="translate({pos.x.toFixed(1)}, {pos.y.toFixed(1)})" class="pointer-events-none">
					{#if radioKm && radioKm > 0}
						<circle r={radioKm * escala(zoom) / (40075 * Math.cos(pin.lat * Math.PI / 180))}
							stroke="#4c6393" fill="#4c6393" fill-opacity="0.15" stroke-width="2" />
					{/if}
					<circle r="16" fill="rgba(24, 24, 27, 0.14)" />
					<path
						d="M0,0 C-6,-9 -11,-15 -11,-21 A11,11 0 1,1 11,-21 C11,-15 6,-9 0,0 Z"
						fill="#18181b"
						stroke="#ffffff"
						stroke-width="2"
					/>
					<circle cx="0" cy="-21" r="4" fill="#ffffff" />
				</g>
			{/if}
		</svg>

		<!-- Controles flotantes minimalistas -->
		<div
			data-map-control
			class="absolute left-3 z-10 {modoPin ? 'top-3' : 'bottom-[calc(9.8rem+env(safe-area-inset-bottom))]'} flex flex-col overflow-hidden rounded-control bg-surface shadow-overlay"
		>
			<button
				type="button"
				onclick={() => cambiarZoom(1)}
				disabled={zoom >= MAX_ZOOM}
				aria-label="Acercar mapa"
				class="inline-flex size-11 cursor-pointer items-center justify-center border-b border-separator text-foreground hover:bg-default/60 disabled:opacity-40"
			>
				<Plus class="size-3.5" />
			</button>
			<button
				type="button"
				onclick={() => cambiarZoom(-1)}
				disabled={zoom <= MIN_ZOOM}
				aria-label="Alejar mapa"
				class="inline-flex size-11 cursor-pointer items-center justify-center border-b border-separator text-foreground hover:bg-default/60 disabled:opacity-40"
			>
				<Minus class="size-3.5" />
			</button>
			<button
				type="button"
				onclick={irAMiUbicacion}
				aria-label="Centrar en mi ubicación actual"
				title="Mi ubicación"
				class="inline-flex size-11 cursor-pointer items-center justify-center text-foreground hover:bg-default/60"
			>
				<LocateFixed class="size-3.5" />
			</button>
		</div>

		{#if modoPin && radioKm == null}
			<div
				class="pointer-events-none absolute top-3 right-3 left-13 z-10 rounded-control bg-foreground px-3 py-1.5 text-caption font-medium text-background shadow-overlay sm:left-auto"
			>
				{pin
					? `Pin: ${pin.lat.toFixed(4)}, ${pin.lng.toFixed(4)} · tocá para ajustar`
					: 'Tocá el punto exacto en el mapa'}
			</div>
		{/if}

		{#if tooltip && !arrastrando}
			<div
				class="pointer-events-none absolute z-20 max-w-56 -translate-x-1/2 -translate-y-[calc(100%+12px)] rounded-md bg-foreground px-2.5 py-1 text-caption font-medium text-background shadow-overlay"
				style="left: {Math.max(60, Math.min(ancho - 60, tooltip.x))}px; top: {Math.max(36, tooltip.y)}px;"
			>
				{tooltip.texto}
			</div>
		{/if}

		<div
			data-map-control
			class="absolute right-2 z-10 {modoPin ? 'bottom-2' : 'bottom-[calc(9.6rem+env(safe-area-inset-bottom))]'} rounded-sm bg-surface/90 px-1.5 py-0.5 text-[10px] text-muted"
		>
			©
			<a
				href="https://www.openstreetmap.org/copyright"
				target="_blank"
				rel="noopener noreferrer"
				class="underline">OpenStreetMap</a
			>
		</div>
	</div>

	{#if !modoPin}
		<details class="absolute right-3 bottom-[calc(11.6rem+env(safe-area-inset-bottom))] z-20">
			<summary aria-label="Capas y referencias del mapa" class="grid size-11 cursor-pointer list-none place-items-center rounded-full bg-surface shadow-md {mostrarRefugios ? 'text-[#4c6393] ring-2 ring-[#4c6393]' : ''}">
				<Layers class="size-5" />
			</summary>
			<div class="absolute right-13 bottom-0 w-52 rounded-2xl bg-surface px-4 pt-3 text-xs text-muted shadow-lg">
				<div class="flex flex-wrap items-center gap-3">
					<span class="inline-flex items-center gap-1.5">
						<span class="size-2 rounded-full bg-foreground" aria-hidden="true"></span>
						Punto activo
					</span>
					<span class="inline-flex items-center gap-1.5">
						<span class="size-2 rounded-full bg-danger" aria-hidden="true"></span>
						Urgente
					</span>
				</div>

				<label class="inline-flex min-h-11 cursor-pointer items-center gap-1.5 font-medium text-foreground select-none">
					<input
						type="checkbox"
						checked={mostrarRefugios}
						onchange={(e) => {
							mostrarRefugios = e.currentTarget.checked;
							onToggleRefugios?.(mostrarRefugios);
						}}
						class="size-3.5 accent-accent rounded-xs"
					/>
					Ver refugios ({refugios.length})
				</label>
			</div>
		</details>
	{/if}
</div>
