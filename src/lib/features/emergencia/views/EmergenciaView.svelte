<script lang="ts">
	import { tick } from 'svelte';
	import { crearPwa } from '#lib/shared/pwa.svelte.js';
	import { page } from '$app/state';
	import SelectorZona from '#lib/shared/SelectorZona.svelte';
	import Creditos from '#lib/shared/Creditos.svelte';
	import type { DatosPublicosEmergencia, LugarPublico } from '../emergencia.server';
	import { claseChipTarea, tiempoRelativo } from '#lib/shared/coordenadas.js';
	import { fieldClass } from '#lib/ui/utils.js';
	import AyudarDialog from '#lib/features/voluntarios/components/AyudarDialog.svelte';
	import InscripcionVoluntarioDialog from '#lib/features/voluntarios/components/InscripcionVoluntarioDialog.svelte';
	import PedidoFamiliaDialog from '#lib/features/pedidos/components/PedidoFamiliaDialog.svelte';
	import { SlidersHorizontal, CheckCircle2, HandHeart, ListFilter, Map as MapIcon, MapPinPlus, MessageCircleHeart, Ellipsis, ChevronLeft, ChevronRight, Phone, Users, House, Building2, Lock, Info, Download, Search, X } from '@lucide/svelte';
	import SituacionEmergencia from '../components/SituacionEmergencia.svelte';
	import CargarLugarDialog from '../components/CargarLugarDialog.svelte';
	import CargarOrgDialog from '../components/CargarOrgDialog.svelte';
	import DetalleLugarDialog from '../components/DetalleLugarDialog.svelte';
	import MapaEmergencia from '../components/MapaEmergencia.svelte';
	import SeccionOrganizaciones from '../components/SeccionOrganizaciones.svelte';
	import SeccionRefugios from '../components/SeccionRefugios.svelte';
	import SeccionSumate from '../components/SeccionSumate.svelte';

	let { data }: { data: DatosPublicosEmergencia } = $props();

	const pwa = crearPwa();
	let buscador: HTMLInputElement;
	let lista: HTMLDivElement;
	let filtrosAbiertos = $state(false);
	const normalizar = (valor: string) => valor.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
	async function verLista(enfocar: boolean) {
		vista = 'lista';
		await tick();
		if (enfocar) lista.scrollTop = 0;
		if (enfocar) buscador.focus();
	}

	// Estado de filtros y selección geográfica
	let ambito = $state<'todo' | 'asuncion' | 'central'>('todo');
	let filtroUbicacion = $state(''); // '' | 'zona:<k>' | 'barrio:<id>'
	let filtroTarea = $state('');
	let busqueda = $state('');
	let mostrarCerrados = $state(false);
	let mostrarRefugiosMapa = $state(false);

	// Modales / hojas inferiores
	let lugarDetalleId = $state<string | null>(null);
	let modalDetalleAbierto = $state(false);
	let modalCargarLugar = $state(false);
	let modalCargarOrg = $state(false);
	let modalAyuda = $state(false);
	let modalVoluntario = $state(false);
	let modalPedidoFamilia = $state(false);
	let lugarParaVoluntario = $state<LugarPublico | null>(null);

	// Registro local en el dispositivo de lugares donde tocó «Voy a ir» hoy
	let marcadosVoy = $state<Record<string, true>>({});

	$effect(() => {
		try {
			const hoy = new Date().toISOString().slice(0, 10);
			const guardado = localStorage.getItem(`kuarahy_voy_${hoy}`);
			if (guardado) marcadosVoy = JSON.parse(guardado) as Record<string, true>;
		} catch {
			// Ignorar modo incógnito estricto.
		}
	});

	function recordarVoyLocal(lugarId: string) {
		marcadosVoy = { ...marcadosVoy, [lugarId]: true };
		try {
			const hoy = new Date().toISOString().slice(0, 10);
			localStorage.setItem(`kuarahy_voy_${hoy}`, JSON.stringify(marcadosVoy));
		} catch {
			// Ignorar si falla localStorage.
		}
	}

	// Diccionarios rápidos
	const nombreZona = $derived(Object.fromEntries(data.zonas.map((z) => [z.k, z.nombre])));
	const grupoDeZona = $derived(Object.fromEntries(data.zonas.map((z) => [z.k, z.grupo])));
	const nombreBarrio = $derived(Object.fromEntries(data.barrios.map((b) => [b.id, b.nombre])));
	const nombreTipoTarea = $derived(Object.fromEntries(data.tiposTarea.map((t) => [t.k, t.nombre])));

	function estaCerrado(l: LugarPublico): boolean {
		if (l.estado === 'cerrado') return true;
		const ultima = l.novedades[0];
		return ultima?.estadoK === 'cerrado' || ultima?.estadoK === 'ya_no';
	}

	const lugaresBase = $derived(
		mostrarCerrados ? data.lugares : data.lugares.filter((l) => !estaCerrado(l))
	);

	const lugaresActivosTotal = $derived(data.lugares.filter((l) => !estaCerrado(l)).length);
	const lugaresUrgentesTotal = $derived(
		data.lugares.filter((l) => !estaCerrado(l) && l.tipoK === 'rescate').length
	);

	const zonaSeleccionadaMapa = $derived.by(() => {
		if (filtroUbicacion.startsWith('zona:')) return filtroUbicacion.slice(5);
		if (ambito === 'asuncion') return '__asuncion__';
		if (ambito === 'central') return '__central__';
		return '';
	});

	const barrioSeleccionadoMapa = $derived(
		filtroUbicacion.startsWith('barrio:') ? Number(filtroUbicacion.slice(7)) : null
	);

	const lugaresFiltrados = $derived.by(() => {
		const q = normalizar(busqueda.trim());
		return lugaresBase.filter((l) => {
			if (ambito === 'asuncion' && l.zonaK && grupoDeZona[l.zonaK] !== 'Asunción') return false;
			if (ambito === 'central' && l.zonaK && grupoDeZona[l.zonaK] !== 'Central') return false;

			if (filtroUbicacion.startsWith('zona:')) {
				const zk = filtroUbicacion.slice(5);
				if (l.zonaK !== zk) return false;
			} else if (filtroUbicacion.startsWith('barrio:')) {
				const bid = Number(filtroUbicacion.slice(7));
				if (l.barrioId !== bid) return false;
			}

			if (filtroTarea && l.tipoK !== filtroTarea) return false;

			if (q) {
				const barrioTxt =
					l.barrioId != null ? (nombreBarrio[l.barrioId] ?? '') : (l.barrioOtro ?? '');
				const zonaTxt = l.zonaK ? (nombreZona[l.zonaK] ?? '') : '';
				const bolsa = [
					l.nombre,
					l.queNecesitan ?? '',
					l.direccion ?? '',
					l.quienes ?? '',
					barrioTxt,
					zonaTxt,
					nombreTipoTarea[l.tipoK] ?? ''
				]
					.join(' ')
					.toLowerCase();
				if (!normalizar(bolsa).includes(q)) return false;
			}
			return true;
		});
	});

	// Conteos para el selector jerárquico de zonas y barrios (como en Emergencia nacional)
	const conteoZona = $derived.by(() => {
		const m = new Map<string, number>();
		for (const l of lugaresBase) {
			if (l.zonaK) m.set(l.zonaK, (m.get(l.zonaK) ?? 0) + 1);
		}
		return m;
	});

	const conteoBarrio = $derived.by(() => {
		const m = new Map<number, number>();
		for (const l of lugaresBase) {
			if (l.barrioId != null) m.set(l.barrioId, (m.get(l.barrioId) ?? 0) + 1);
		}
		return m;
	});

	const opcionesZona = $derived([
		{ id: '', nombre: 'Todas las zonas', grupo: '' },
		{ id: 'asuncion', nombre: 'Toda Asunción', grupo: '' },
		{ id: 'central', nombre: 'Todo Central', grupo: '' },
		...data.zonas.flatMap(z => {
			const grupo = z.grupo === 'Central' ? 'Central' : 'Asunción · ' + z.nombre;
			return [
				{ id: 'zona:' + z.k, nombre: z.nombre + ' (' + (conteoZona.get(z.k) ?? 0) + ')', grupo },
				...data.barrios.filter(b => b.zonaK === z.k).map(b => ({
					id: 'barrio:' + b.id, nombre: b.nombre + ' (' + (conteoBarrio.get(b.id) ?? 0) + ')', grupo
				}))
			];
		})
	]);
	const zonaLista = $derived(filtroUbicacion || (ambito === 'todo' ? '' : ambito));

	function cambiarZona(id: string) {
		ambito = id === 'asuncion' || id === 'central' ? id : 'todo';
		filtroUbicacion = id.includes(':') ? id : '';
	}

	const lugarDetalle = $derived(
		lugarDetalleId ? (data.lugares.find((l) => l.id === lugarDetalleId) ?? null) : null
	);

	function abrirDetalle(lugar: LugarPublico) {
		lugarDetalleId = lugar.id;
		modalDetalleAbierto = true;
	}

	function limpiarFiltros() {
		ambito = 'todo';
		filtroUbicacion = '';
		filtroTarea = '';
		busqueda = '';
		mostrarCerrados = false;
	}

	const hayFiltrosActivos = $derived(
		mostrarCerrados || ambito !== 'todo' || filtroUbicacion !== '' || filtroTarea !== '' || busqueda.trim() !== ''
	);

	const opciones = [
		{ id: 'equipos', nombre: 'Equipos de voluntarios', icono: Users },
		{ id: 'refugios', nombre: 'Refugios y recomendaciones', icono: House },
		{ id: 'organizaciones', nombre: 'Organizaciones', icono: Building2 },
		{ id: 'contactos', nombre: 'Teléfonos y cifras oficiales', icono: Phone },
		{ id: 'creditos', nombre: 'Acerca de Kuarahy', icono: Info }
	] as const;
	type Vista = 'mapa' | 'lista' | 'mas' | typeof opciones[number]['id'];
	let vista = $state<Vista>('mapa');
	$effect(() => {
		if (page.url.searchParams.get('vista') === 'equipos' || page.url.hash === '#sumate') vista = 'equipos';
		else if (page.url.hash === '#mapa') vista = 'mapa';
	});

	const ubicacionActual = $derived(
		barrioSeleccionadoMapa !== null ? nombreBarrio[barrioSeleccionadoMapa]
			: filtroUbicacion.startsWith('zona:') ? nombreZona[filtroUbicacion.slice(5)] : ''
	);
</script>

<section id="mapa" aria-label="Mapa y lugares donde hacen falta voluntarios">
	<h1 class="sr-only">Kuarahy · Mapa de ayuda en Asunción y Central</h1>
	<div class="relative h-dvh overflow-hidden bg-surface">
		<div class="absolute inset-0" inert={vista !== 'mapa'}>
			<div class="absolute top-[calc(0.75rem+env(safe-area-inset-top))] left-3 z-20 flex rounded-full bg-surface text-sm font-bold text-danger shadow-md">
				<a href="tel:132" class="flex min-h-11 items-center gap-1 px-3" aria-label="132 Bomberos"><Phone class="size-4" />132</a>
				<a href="tel:911" class="grid min-h-11 place-items-center px-3" aria-label="911 Policía">911</a>
			</div>
				<div class="absolute top-[calc(0.75rem+env(safe-area-inset-top))] right-3 z-20 flex items-center rounded-full bg-surface px-1 shadow-md">
					<select aria-label="Ámbito del mapa" class="min-h-11 max-w-[38vw] sm:max-w-48 cursor-pointer rounded-full px-2 text-sm font-semibold"
						value={filtroUbicacion || ambito}
						onchange={(e) => {
							ambito = e.currentTarget.value as typeof ambito;
							filtroUbicacion = '';
						}}
					>
						{#if filtroUbicacion}<option value={filtroUbicacion} disabled>{ubicacionActual}</option>{/if}
						<option value="todo">Todas las zonas</option>
						<option value="asuncion">Asunción</option>
						<option value="central">Central</option>
					</select>
					{#if filtroUbicacion}
						<button type="button" class="grid size-11 cursor-pointer place-items-center" aria-label="Quitar zona seleccionada" onclick={() => (filtroUbicacion = '')}><X class="size-4" /></button>
					{/if}
				</div>
				<MapaEmergencia
					sinConexion={pwa.sinConexion}
					zonas={data.zonas}
					barrios={data.barrios}
					lugares={lugaresFiltrados}
					refugios={data.refugios}
					zonaSeleccionada={zonaSeleccionadaMapa}
					barrioSeleccionado={barrioSeleccionadoMapa}
					bind:mostrarRefugios={mostrarRefugiosMapa}
					alturaClase="min-h-0 flex-1 rounded-none!"
					onSelectBarrio={(b) => {
						ambito = 'todo';
						filtroUbicacion = filtroUbicacion === `barrio:${b.id}` ? '' : `barrio:${b.id}`;
					}}
					onSelectZona={(zk) => {
						ambito = 'todo';
						filtroUbicacion = filtroUbicacion === `zona:${zk}` ? '' : `zona:${zk}`;
					}}
					onSelectLugar={(l) => abrirDetalle(l)}
				/>
		</div>
		<div bind:this={lista} id="lugares" class="panel {vista === 'lista' ? 'flex' : 'hidden'}" aria-label="Lista de lugares">
			<div class="sticky top-0 z-10 grid gap-2 bg-surface pb-2">
				<div class="flex items-center justify-between gap-2">
					<button type="button" aria-label="Volver al mapa" class="flex min-h-11 cursor-pointer items-center gap-1 text-sm font-semibold text-[#4c6393]" onclick={() => (vista = 'mapa')}>
						<ChevronLeft class="size-5" /> Mapa
					</button>
					<h2 class="text-base font-semibold">Dónde ayudar</h2>
					<button class="flex min-h-11 cursor-pointer items-center gap-1 text-sm font-semibold text-[#4c6393]" onclick={() => (modalCargarLugar = true)}>
						<MapPinPlus class="size-4" /> Sumar
					</button>
				</div>
				<div class="flex items-center gap-2">
					<div class="relative min-w-0 flex-1">
						<Search class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
						<input type="search" bind:this={buscador} bind:value={busqueda}
							oninput={() => (lista.scrollTop = 0)} placeholder="Barrio, lugar o tarea" aria-label="Buscar lugares"
							class="{fieldClass} rounded-full ps-10 pe-3" />
					</div>
					<button class="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-border px-3 text-sm font-semibold text-[#4c6393] aria-expanded:bg-[#e7edf8]"
						aria-expanded={filtrosAbiertos} onclick={() => { filtrosAbiertos = !filtrosAbiertos; lista.scrollTop = 0; }}>
						<SlidersHorizontal class="size-4" /> Filtros
					</button>
				</div>
			</div>
			{#if filtrosAbiertos}
				<div class="grid gap-3">
					<SelectorZona opciones={opcionesZona} valor={zonaLista} alElegir={cambiarZona} />
					<div class="flex flex-wrap gap-1.5" role="group" aria-label="Tipo de tarea">
						{#each data.tiposTarea as t (t.k)}
							<button class="min-h-10 cursor-pointer rounded-full border border-border px-3 text-xs font-medium aria-pressed:border-[#4c6393] aria-pressed:bg-[#e7edf8] aria-pressed:text-[#263f6b]"
								aria-pressed={filtroTarea === t.k} onclick={() => (filtroTarea = filtroTarea === t.k ? '' : t.k)}>{t.nombre}</button>
						{/each}
					</div>
					<label class="flex min-h-11 cursor-pointer items-center gap-2 text-sm"><input type="checkbox" bind:checked={mostrarCerrados} class="size-4 accent-[#4c6393]" /> Incluir lugares que ya terminaron</label>
					<button class="min-h-11 cursor-pointer rounded-xl bg-[#4c6393] font-semibold text-white" onclick={() => { filtrosAbiertos = false; lista.scrollTop = 0; }}>Ver resultados ({lugaresFiltrados.length})</button>
				</div>
			{/if}
			<div class="flex flex-wrap items-center justify-between gap-1 text-xs text-muted">
				<span aria-live="polite">{lugaresFiltrados.length} {lugaresFiltrados.length === 1 ? 'lugar' : 'lugares'}</span>
				{#if hayFiltrosActivos}
					<button class="cursor-pointer font-semibold text-[#4c6393]" onclick={limpiarFiltros}>Limpiar filtros</button>
				{/if}
			</div>
			{#if zonaLista || filtroTarea || mostrarCerrados}
				<div class="flex flex-wrap gap-2">
					{#each [zonaLista && opcionesZona.find(o => o.id === zonaLista)?.nombre, nombreTipoTarea[filtroTarea], mostrarCerrados && 'Incluye finalizados'] as texto, i}
						{#if texto}
							<button class="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-full bg-[#e7edf8] px-3 text-xs font-semibold text-[#263f6b]"
								onclick={() => { if (i === 0) cambiarZona(''); else if (i === 1) filtroTarea = ''; else mostrarCerrados = false; }}>
								{texto} <X class="size-3.5" />
							</button>
						{/if}
					{/each}
				</div>
			{/if}
			<section aria-label="Resultados" class="divide-y divide-border">
				{#each lugaresFiltrados as lugar (lugar.id)}
					{@const cerrado = estaCerrado(lugar)}
					{@const barrio = lugar.barrioId != null ? nombreBarrio[lugar.barrioId] : lugar.barrioOtro}
					<button type="button" onclick={() => abrirDetalle(lugar)}
						class="group flex w-full cursor-pointer items-center gap-2 py-4 text-left hover:bg-default/30">
						<span class="grid min-w-0 flex-1 gap-1.5">
							<span class="flex flex-wrap items-center justify-between gap-1 text-xs text-muted">
								<span class="rounded-full px-2.5 py-1 font-semibold {claseChipTarea(lugar.tipoK)}">
									{cerrado ? 'Terminó' : nombreTipoTarea[lugar.tipoK] ?? lugar.tipoK}
								</span>
								{tiempoRelativo(lugar.actualizado)}
							</span>
							<strong class="text-base leading-snug group-hover:text-[#4c6393]">{lugar.nombre}</strong>
							<span class="text-xs text-muted">{[barrio, lugar.zonaK && nombreZona[lugar.zonaK], lugar.horario].filter(Boolean).join(' · ')}</span>
							{#if lugar.queNecesitan}<span class="line-clamp-2 text-sm leading-snug">{lugar.queNecesitan}</span>{/if}
							<span class="flex items-center gap-3 text-xs font-medium">
								{#if lugar.verificado}<span class="inline-flex items-center gap-1 text-success"><CheckCircle2 class="size-3.5" />Verificado</span>{/if}
								{#if marcadosVoy[lugar.id] || lugar.voyAIr > 0}<span>{marcadosVoy[lugar.id] ? 'Vas a ir' : lugar.voyAIr + ' van'}</span>{/if}
							</span>
						</span>
						<ChevronRight class="size-4 shrink-0 text-muted" />
					</button>
				{:else}
					<div class="grid gap-3 py-8 text-center">
						<strong>No encontramos lugares con esos filtros.</strong>
						{#if hayFiltrosActivos}<button class="min-h-11 cursor-pointer font-semibold text-[#4c6393]" onclick={limpiarFiltros}>Ver todos los lugares</button>{/if}
					</div>
				{/each}
			</section>
		</div>
		{#if vista !== 'mapa' && vista !== 'lista'}
			<div class="panel flex" class:menu={vista === 'mas'}>
				{#if vista === 'mas'}
					<h2 class="text-xl font-bold">Más opciones</h2>
					<div class="flex flex-col divide-y divide-border">
						<button class="opcion" onclick={() => (modalCargarLugar = true)}><MapPinPlus /> Sumar un lugar <ChevronRight /></button>
						{#each opciones as opcion (opcion.id)}
							<button class="opcion" onclick={() => (vista = opcion.id)}>
								<opcion.icono /> {opcion.nombre} <ChevronRight />
							</button>
						{/each}
						{#if !pwa.instalada}
							<button class="opcion" onclick={pwa.instalar}><Download /> Instalar Kuarahy <ChevronRight /></button>
							{#if pwa.instrucciones}
								<p class="py-3 text-sm">En iPhone, abrí Safari y elegí Compartir → Agregar a inicio. En Android o escritorio, buscá «Instalar» en el menú del navegador. Usá HTTPS o localhost.</p>
							{/if}
						{/if}
						{#if pwa.sinConexion}
							<span class="opcion text-muted"><Lock /> Coordinación requiere conexión</span>
						{:else}
							<a class="opcion" href="/panel" data-sveltekit-reload><Lock /> Coordinación <ChevronRight /></a>
						{/if}
					</div>
				{:else}
					<button type="button" class="flex min-h-11 cursor-pointer items-center gap-1 font-semibold text-[#4c6393]" onclick={() => (vista = 'mas')}>
						<ChevronLeft class="size-5" /> Más opciones
					</button>
				{/if}
				{#if vista === 'contactos'}
					<SituacionEmergencia
						situacionOficial={data.situacionOficial}
						lugaresActivos={lugaresActivosTotal}
						lugaresUrgentes={lugaresUrgentesTotal}
						totalOrganizaciones={data.organizaciones.length}
						totalGrupos={data.gruposWhatsapp.length}
						totalVoyAIr={data.totalVoyAIr}
						generadoEn={data.generadoEn}
					/>
				{:else if vista === 'equipos'}
					<SeccionSumate
						grupos={data.gruposWhatsapp}
						formularios={data.formularios}
						onAbrirInscripcion={() => {
							lugarParaVoluntario = null;
							modalVoluntario = true;
						}}
					/>
				{:else if vista === 'organizaciones'}
					<SeccionOrganizaciones
						organizaciones={data.organizaciones}
						tiposOrganizacion={data.tiposOrganizacion}
						{nombreZona}
						{nombreBarrio}
						onSumarOrg={() => (modalCargarOrg = true)}
					/>
				{:else if vista === 'refugios'}
					<SeccionRefugios refugios={data.refugios} />
				{:else if vista === 'creditos'}
					<Creditos />
				{/if}
			</div>
		{/if}
		{#if pwa.sinConexion}
			<div role="status" class="aviso" class:enMapa={vista === 'mapa'}>
				<span>Sin conexión · Datos del {new Date(data.generadoEn).toLocaleString('es-PY', { dateStyle: 'short', timeStyle: 'short' })}</span>
				<button onclick={pwa.actualizar} class="cursor-pointer underline">{pwa.actualizando ? 'Actualizando…' : 'Reintentar'}</button>
			</div>
		{/if}
		<div class="controles">
			{#if vista === 'mapa'}
				<div class="buscar">
					<button class="min-w-0 flex-1 px-4 text-muted" onclick={() => verLista(true)}>
						<Search /><span class="truncate">{busqueda || 'Buscar barrio o lugar'}</span>
					</button>
					<button class="shrink-0 px-3 font-semibold text-[#4c6393]" onclick={() => verLista(false)}>
						<ListFilter /> Lista ({lugaresFiltrados.length})
					</button>
				</div>
			{/if}
			<nav aria-label="Navegación principal" class="barra">
				<div class="pestanas">
					<button aria-pressed={vista === 'mapa' || vista === 'lista'} onclick={() => (vista = 'mapa')}><MapIcon />Mapa</button>
					<button class="text-[#4c6393]" onclick={() => (modalAyuda = true)}><HandHeart />Ayudar</button>
					<button aria-pressed={vista !== 'mapa' && vista !== 'lista'} onclick={() => (vista = 'mas')}><Ellipsis />Más</button>
				</div>
				<button class="pedir" onclick={() => (modalPedidoFamilia = true)}><MessageCircleHeart />Pedir ayuda</button>
			</nav>
		</div>
	</div>
</section>

<!-- Diálogos y hojas inferiores (mobile-first) -->
<DetalleLugarDialog
	bind:open={modalDetalleAbierto}
	lugar={lugarDetalle}
	{nombreTipoTarea}
	{nombreZona}
	{nombreBarrio}
	estadosNovedad={data.estadosNovedad}
	yaMarcoVoy={lugarDetalle ? Boolean(marcadosVoy[lugarDetalle.id]) : false}
	onMarcarVoyLocal={recordarVoyLocal}
	onInscribirVoluntarioAqui={(l) => {
		lugarParaVoluntario = l;
		modalVoluntario = true;
	}}
	onSelectBarrio={(bid) => {
		ambito = 'todo';
		filtroUbicacion = `barrio:${bid}`;
	}}
/>

<CargarLugarDialog
	bind:open={modalCargarLugar}
	zonas={data.zonas}
	barrios={data.barrios}
	tiposTarea={data.tiposTarea}
	onLugarCreado={(id) => {
		lugarDetalleId = id;
		modalDetalleAbierto = true;
	}}
/>

<CargarOrgDialog
	bind:open={modalCargarOrg}
	zonas={data.zonas}
	tiposOrganizacion={data.tiposOrganizacion}
/>

<AyudarDialog
	bind:open={modalAyuda}
	ahora={() => {
		mostrarCerrados = false;
		filtrosAbiertos = false;
		busqueda = filtroTarea = '';
		lista.scrollTop = 0;
		vista = 'lista';
	}}
	inscribir={() => {
		lugarParaVoluntario = null;
		modalVoluntario = true;
	}}
/>

<InscripcionVoluntarioDialog
	bind:open={modalVoluntario}
	barrios={data.barrios}
	zonas={data.zonas}
	lugarPreseleccionado={lugarParaVoluntario}
/>

<PedidoFamiliaDialog
	bind:open={modalPedidoFamilia}
	zonas={data.zonas}
	barrios={data.barrios}
/>

<style>
	.controles {
		position: absolute;
		z-index: 35;
		bottom: calc(12px + env(safe-area-inset-bottom));
		left: 50%;
		transform: translateX(-50%);
		width: min(29rem, calc(100% - 24px));
		display: grid;
		gap: 12px;
	}
	.aviso {
		position: absolute;
		top: calc(6px + env(safe-area-inset-top));
		inset-inline: 8px;
		z-index: 36;
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 8px;
		max-width: 400px;
		margin: auto;
		padding: 8px 12px;
		background: var(--warning-soft);
		color: var(--warning-soft-foreground);
		border-radius: 14px;
		font-size: 12px;
	}
	.aviso.enMapa { top: calc(64px + env(safe-area-inset-top)); }
	.panel:has(~ .aviso) { padding-top: calc(58px + env(safe-area-inset-top)); }
	.buscar, .pestanas, .barra .pedir {
		background: var(--surface);
		border-radius: 999px;
		box-shadow: 0 3px 18px #18181b21, 0 1px 3px #18181b12;
	}
	.buscar, .buscar button, .barra { display: flex; align-items: center; }
	.buscar button { gap: 8px; min-height: 50px; font-size: 14px; cursor: pointer; }
	.buscar button + button { font-size: 12px; }
	.buscar :global(svg) { width: 18px; height: 18px; flex-shrink: 0; }
	.barra { gap: 12px; }
	.pestanas { display: grid; grid-template-columns: repeat(3, 1fr); flex: 1; padding: 5px; }
	.barra button {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		cursor: pointer;
		gap: 3px;
		height: 60px;
		font-size: 12px;
		font-weight: 600;
		border-radius: 999px;
	}
	.barra .pedir { width: 70px; height: 70px; background: #4c6393; color: white; font-size: 10px; }
	.barra .pedir:hover { background: #3f5582; }
	.barra :global(svg), .opcion :global(svg) { width: 22px; height: 22px; }
	.pestanas button:hover, .opcion:hover { background: var(--surface-secondary); }
	.barra button[aria-pressed='true'] { background: #e7edf8; color: #263f6b; }
	.panel {
		position: absolute;
		inset: 0;
		z-index: 30;
		flex-direction: column;
		gap: 16px;
		background: var(--surface);
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: calc(16px + env(safe-area-inset-top)) 16px calc(104px + env(safe-area-inset-bottom));
		scroll-padding-bottom: 104px;
	}
	.panel > :global(*) { flex-shrink: 0; }
	.opcion {
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 54px;
		cursor: pointer;
		font-weight: 550;
		text-align: left;
		font-size: 14px;
	}
	.opcion :global(svg:last-child) { margin-left: auto; width: 16px; }
	@media (min-width: 768px) {
		.panel {
			width: min(460px, 47vw);
			inset: 12px auto 100px 12px;
			border-radius: 18px;
			box-shadow: 0 4px 24px #18181b26;
			padding: 20px;
		}
		.menu { top: auto; max-height: calc(100% - 112px); }
	}
</style>
