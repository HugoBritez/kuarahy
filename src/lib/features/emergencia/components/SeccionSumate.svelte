<script lang="ts">
	import { untrack } from 'svelte';
	import { MapPin, Users, ArrowRight, ExternalLink } from '@lucide/svelte';
	import { Button, Dialog, Select, toast } from '#lib/ui/index.js';
	import SelectorZona from '#lib/shared/SelectorZona.svelte';
	import { CATEGORIAS, esCategoria } from '#lib/features/permisos/permisos.js';
	import type { MiPerfil } from '#lib/features/voluntarios/voluntarios.js';
	import type { DatosPublicosEmergencia as Datos } from '../emergencia.server';

	type Grupo = Datos['gruposWhatsapp'][number];
	let { versionPerfil, grupos, zonas, zonaInicial, formularios, onAbrirInscripcion }: {
		versionPerfil: number;
		grupos: Grupo[];
		zonas: Datos['zonas'];
		zonaInicial: string;
		formularios: Datos['formularios'];
		onAbrirInscripcion: (grupo?: Grupo) => void;
	} = $props();

	const opciones = $derived([{ id: '', nombre: 'Todas las ciudades', grupo: '' },
		...zonas.map(z => ({ id: z.k, nombre: z.grupo === 'Asunción' ? 'Asunción · ' + z.nombre : z.nombre, grupo: z.grupo }))]);
	const areas = [{ value: 'todas', label: 'Todas las áreas' },
		...Object.entries(CATEGORIAS).map(([value, label]) => ({ value, label }))];
	let ciudad = $state(untrack(() => zonaInicial));
	let area = $state('todas');
	let perfil = $state<MiPerfil | null>(null);
	const actual = $derived(grupos.find(g => g.id === perfil?.grupoId));
	const alternativas = $derived(grupos.filter(g => g.id !== perfil?.grupoId &&
		(!perfil || !g.zonaK || g.zonaK === perfil.zonaK)));
	const visibles = $derived(alternativas.filter(g => (perfil || !ciudad || g.zonaK === ciudad) &&
		(area === 'todas' || g.categoria === area)));
	let elegido = $state<Grupo>();
	let confirmar = $state(false);
	let enviando = $state(false);
	let error = $state('');

	async function consultar() {
		const r = await fetch('/api/voluntariado?estado');
		if (!r.ok) throw new Error();
		perfil = (await r.json()).perfil;
	}
	$effect(() => {
		void versionPerfil;
		void consultar().catch(() => {});
	});

	async function elegir(g?: Grupo) {
		enviando = true;
		try {
			await consultar();
			if (!perfil) return onAbrirInscripcion(g);
			if (!g || perfil.grupoId === g.id) return toast.success('Ya estás en la lista de voluntarios.');
			elegido = g;
			error = '';
			confirmar = true;
		} catch {
			toast.error('Revisá tu conexión y volvé a intentar.');
		} finally { enviando = false; }
	}

	async function sumarme() {
		if (!perfil || enviando) return;
		enviando = true;
		try {
			const r = await fetch('/api/voluntariado', { method: 'POST',
				body: new URLSearchParams({ accion: elegido ? 'equipo' : 'dejarEquipo',
					anterior: perfil.grupoId ?? '', grupoId: elegido?.id ?? '', nuevaArea: elegido?.categoria ?? '' }) });
			if (!r.ok) throw new Error();
			perfil.grupo = elegido?.nombre ?? null;
			perfil.grupoId = elegido?.id ?? null;
			perfil.estado = 'pendiente';
			if (elegido?.categoria) perfil.categorias = [elegido.categoria, ...perfil.categorias.filter(c => c !== elegido?.categoria)];
			area = 'todas';
			confirmar = false;
			toast.success(elegido ? '¡Ya te anotaste! Coordinación te va a contactar.' : 'Saliste del equipo. Tu perfil sigue disponible.');
		} catch {
			error = 'No pudimos confirmar tu inscripción. Revisá tu perfil y la conexión.';
		} finally { enviando = false; }
	}
</script>

<section id="sumate" class="grid gap-2 sm:gap-4">
	<header>
		<h2 class="text-2xl font-bold tracking-tight text-navy">Equipos de voluntarios</h2>
		{#if !perfil?.grupo}<p class="mt-1 text-sm leading-relaxed text-muted">Al anotarte, te contactan por teléfono o WhatsApp.</p>{/if}
	</header>
	{#if perfil?.grupo}
		<div class="rounded-2xl bg-[#e8ecf4] px-4 pt-4 pb-1 text-navy">
			<p class="text-sm">Mi equipo · {perfil.estado === 'activo' ? 'Confirmado' : 'Por confirmar'}</p>
			<strong class="block text-lg">{perfil.grupo}</strong>
			<p class="text-sm">{perfil.zona}{#if esCategoria(actual?.categoria)} · {CATEGORIAS[actual.categoria]}{/if}</p>
			{#if actual?.descripcion}<p class="mt-2 text-sm">{actual.descripcion}</p>{/if}
			{#if perfil.estado !== 'activo'}<p class="mt-2 text-sm">Coordinación te va a llamar o escribir para confirmar.</p>{/if}
			<button class="min-h-11 cursor-pointer text-sm font-medium underline" onclick={() => {
				elegido = undefined; error = ''; confirmar = true;
			}}>Salir del equipo</button>
		</div>
	{/if}
	{#if perfil}
		<h3 class="mt-2 font-semibold">{perfil.grupo ? 'Otros equipos' : 'Equipos'} en {perfil.zona}</h3>
	{/if}
	{#if perfil && alternativas.length === 0}
		<p class="text-sm text-muted">Todavía no hay {perfil.grupo ? 'otras' : ''} convocatorias en tu ciudad.</p>
	{:else}
	<div class="mt-1 grid gap-2">
		{#if !perfil}<SelectorZona {opciones} valor={ciudad} alElegir={id => ciudad = id}/>{/if}
		<Select class="rounded-2xl border border-border bg-surface" items={areas} bind:value={area} ariaLabel="Área de trabajo"/>
	</div>
	<div>
		<div class="flex min-h-9 items-center justify-between">
			<h3 aria-live="polite" class="font-semibold">{visibles.length === 1 ? '1 equipo' : visibles.length + ' equipos'}</h3>
			{#if (!perfil && ciudad) || area !== 'todas'}
				<button class="min-h-11 cursor-pointer text-sm font-semibold text-[#4c6393]" onclick={() => { ciudad = ''; area = 'todas'; }}>Ver todos</button>
			{/if}
		</div>
		<div class="grid gap-3">
			{#each visibles as g (g.id)}
				<article class="grid gap-2 rounded-2xl border border-border p-3 sm:p-4">
					<div class="flex items-start gap-2 text-sm font-medium text-[#4c6393]">
						<MapPin class="mt-0.5 size-4 shrink-0"/>
						{opciones.find(o => o.id === g.zonaK)?.nombre ?? 'Zona por confirmar'}
						{#if esCategoria(g.categoria)} · {CATEGORIAS[g.categoria]}{/if}
					</div>
					<h4 class="text-lg font-bold leading-tight text-navy">{g.nombre}</h4>
					{#if g.descripcion}<p class="text-sm leading-relaxed">{g.descripcion}</p>{/if}
					{#if g.fuente}<small class="text-muted">Fuente: {g.fuente}</small>{/if}
					{#if perfil?.grupoId !== g.id}
						<Button disabled={enviando} onclick={() => elegir(g)} fullWidth class="mt-2 min-h-12 bg-[#4c6393] text-white hover:bg-[#3f5582]">
							<Users class="size-5"/>{perfil?.grupoId ? 'Cambiar a este equipo' : 'Sumarme al equipo'}
						</Button>
					{/if}
				</article>
			{:else}
				<p class="py-3 text-muted">Todavía no hay equipos para esta búsqueda.</p>
			{/each}
		</div>
	</div>
	{/if}
	{#if !perfil}
		<div class="rounded-2xl bg-[#eef2f9] p-4 text-navy">
			<p class="font-semibold">¿Querés ayudar por tu cuenta?</p>
			<button class="flex min-h-11 cursor-pointer items-center gap-2 font-semibold text-[#405580]" disabled={enviando} onclick={() => elegir()}>Anotarme sin equipo <ArrowRight class="size-4"/></button>
		</div>
	{/if}
	{#if formularios.length}
		<details>
			<summary class="min-h-11 cursor-pointer font-semibold">Formularios de otras organizaciones</summary>
			{#each formularios as f (f.id)}
				<a class="block border-t border-border py-3 text-[#405580]" href={f.link} target="_blank" rel="noopener noreferrer">
					<strong>{f.nombre}</strong> <ExternalLink class="inline size-4"/>
					{#if f.descripcion}<p class="text-sm">{f.descripcion}</p>{/if}
					{#if f.fuente}<small>{f.fuente}</small>{/if}
				</a>
			{/each}
		</details>
	{/if}
</section>

<Dialog bind:open={confirmar} title={elegido?.nombre ?? '¿Salir del equipo?' }>
	{#if perfil && elegido?.zonaK && perfil.zonaK !== elegido.zonaK}
		<p>Este equipo trabaja en otra ciudad. Buscá uno que coincida con tu perfil de {perfil.zona} o pedí a coordinación que actualice tus datos.</p>
		<Button fullWidth class="mt-4" variant="secondary" onclick={() => confirmar = false}>Volver a los equipos</Button>
	{:else}
		{#if !elegido}
			<p>Vas a salir de <strong>{perfil?.grupo}</strong>. Seguís como voluntario y conservás tus datos. Si estás en su grupo de WhatsApp, tenés que salir desde WhatsApp.</p>
		{:else}
		{#if perfil?.grupo}
			<p class="mb-3">Vas a salir de <strong>{perfil.grupo}</strong>. El nuevo equipo tendrá que confirmar tu incorporación. Los grupos de WhatsApp se gestionan por separado.</p>
		{/if}
		{#if perfil && esCategoria(elegido?.categoria) && perfil.categorias[0] !== elegido.categoria}
			<p>Tu área principal en {perfil.zona} pasará a ser <strong>{CATEGORIAS[elegido.categoria]}</strong>. Conservás tus otros intereses.</p>
			<p class="mt-3">La coordinación de esta área podrá ver tu perfil y tu teléfono{perfil.tieneVehiculo ? ', incluidos los datos del conductor, la licencia y el vehículo' : ''}.</p>
		{:else}
			<p>Coordinación usará los datos de tu perfil para llamarte o escribirte.</p>
		{/if}
		{/if}
		{#if error}<p role="alert" class="text-danger">{error}</p>{/if}
		<div class="mt-5 flex gap-2">
			<Button variant="ghost" disabled={enviando} onclick={() => confirmar = false}>Cancelar</Button>
			<Button pending={enviando} onclick={sumarme} class="flex-1 bg-[#4c6393] text-white hover:bg-[#3f5582]">{!elegido ? 'Sí, salir' : perfil?.grupo ? 'Sí, cambiar' : 'Sí, sumarme'}</Button>
		</div>
	{/if}
</Dialog>
