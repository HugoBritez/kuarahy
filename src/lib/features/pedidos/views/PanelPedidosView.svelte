<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { CATEGORIAS, esCategoria } from '#lib/features/permisos/permisos.js';
	import {
		armarLinkMaps,
		linkWhatsappTelefono,
		tiempoRelativo
	} from '#lib/shared/coordenadas.js';
	import { Button, Dialog, Input, Textarea, toast } from '#lib/ui/index.js';
	import { Select } from '#lib/ui/index.js';
	import { AlarmClock, ArrowLeft, ChevronDown, ClipboardList, X, ChevronRight, Clock3, History, Inbox, Lock, MapPin, MessageCircle, Navigation, Phone, Search, SlidersHorizontal, TriangleAlert, UserRound } from '@lucide/svelte';
	import { ESTADOS_PEDIDO, type EstadoPedido } from '../pedidos';
	import TareasPedido from '#lib/features/tareas/components/TareasPedido.svelte';
	import type { cargarHistorialPedido, DatosPedidosPanel } from '../pedidos.server';

	let {
		data,
		form
	}: {
		data: DatosPedidosPanel;
		form?: { accion?: string; error?: string } | null;
	} = $props();

	let paradasSeleccionadas = $state<string[]>([]);
	let editando = $state(false);
	let estadoElegido = $state<EstadoPedido>('nuevo');
	let guardando = $state(false);
	type Historial = NonNullable<Awaited<ReturnType<typeof cargarHistorialPedido>>>;
	let historiales = $state<Record<string, Historial | 'cargando' | 'error'>>({});

	async function verHistorial(id: string) {
		historiales[id] = 'cargando';
		try {
			const res = await fetch('/panel/pedidos/' + encodeURIComponent(id) + '/historial');
			if (!res.ok) throw new Error();
			historiales[id] = await res.json();
		} catch {
			historiales[id] = 'error';
		}
	}

	const nombreZona = $derived(Object.fromEntries(data.zonasDisponibles.map((z) => [z.k, z.nombre])));

	const PESTANAS_ESTADO: { valor: string; etiqueta: string }[] = [
		{ valor: 'activos', etiqueta: 'Activos' },
		{ valor: 'nuevo', etiqueta: 'Nuevo' },
		{ valor: 'alguien_va', etiqueta: 'Alguien va' },
		{ valor: 'resuelto', etiqueta: 'Resuelto' },
		{ valor: 'descartado', etiqueta: 'Descartado' },
		{ valor: 'todos', etiqueta: 'Todos' }
	];

	function aplicarFiltro(cambios: Partial<{ estado: string; zona: string; categoria: string; tareas: string }>) {
		seleccion = null;
		paradasSeleccionadas = [];
		const params = new URLSearchParams();
		const est = cambios.estado ?? data.filtros.estado;
		const z = cambios.zona ?? data.filtros.zona;
		const c = cambios.categoria ?? data.filtros.categoria;
		const t = cambios.tareas ?? data.filtros.tareas;
		if (est && est !== 'activos') params.set('estado', est);
		if (t) params.set('tareas', t);
		if (z) params.set('zona', z);
		if (c) params.set('categoria', c);
		const qs = params.toString();
		void goto(`/panel/pedidos${qs ? `?${qs}` : ''}`, { replace: true, reset: false });
	}

	function alternarParada(id: string) {
		if (paradasSeleccionadas.includes(id)) {
			paradasSeleccionadas = paradasSeleccionadas.filter((x) => x !== id);
		} else if (paradasSeleccionadas.length < 10) {
			paradasSeleccionadas = [...paradasSeleccionadas, id];
		} else {
			toast.error('Google Maps permite hasta 10 paradas por recorrido.');
		}
	}

	// Arma el link de Google Maps con hasta 10 paradas seleccionadas (o las primeras activas con coordenadas)
	const pedidosConCoords = $derived(
		data.pedidos.filter((p) => p.puedeVerFamilia && p.lat != null && p.lng != null)
	);

	const linkRecorridoMaps = $derived.by(() => {
		const elegidos =
			paradasSeleccionadas.length > 0
				? pedidosConCoords.filter((p) => paradasSeleccionadas.includes(p.id))
				: pedidosConCoords.slice(0, 10);
		if (elegidos.length === 0) return null;
		const tramos = elegidos.map((p) => `${p.lat!.toFixed(6)},${p.lng!.toFixed(6)}`);
		return `https://www.google.com/maps/dir/${tramos.join('/')}`;
	});
	type Pedido = DatosPedidosPanel['pedidos'][number];
	let seleccion = $state<string | null>(page.url.searchParams.get('pedido'));
	let busqueda = $state('');
	let filtros = $state(false);
	const categoria = (p: Pedido) => esCategoria(p.categoria) ? CATEGORIAS[p.categoria] : p.categoria.charAt(0).toUpperCase() + p.categoria.slice(1);
	const zona = (p: Pedido) => [nombreZona[p.zonaK] ?? p.zonaK, p.barrio].filter(Boolean).join(' · ');
	const normalizar = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
	const visibles = $derived(data.pedidos.filter(p => normalizar([categoria(p), zona(p), p.descripcion, p.responsable, p.nombreContacto].join(' ')).includes(normalizar(busqueda.trim()))));
	const elegido = $derived(visibles.find(p => p.id === seleccion));
	const actual = $derived(elegido ?? visibles[0]);
	const activos = $derived(data.resumenEstados.nuevo + data.resumenEstados.alguien_va);
	const total = $derived(activos + data.resumenEstados.resuelto + data.resumenEstados.descartado);
	const estadosFiltro = $derived(PESTANAS_ESTADO.map(tab => ({
		value: tab.valor,
		label: tab.etiqueta + ' (' + (tab.valor === 'activos' ? activos : tab.valor === 'todos' ? total : data.resumenEstados[tab.valor as EstadoPedido]) + ')'
	})));
	const filtrosActivos = $derived(Number(!!data.filtros.zona) + Number(!!data.filtros.categoria));
	function limpiar() {
		busqueda = '';
		aplicarFiltro({ zona: '', categoria: '', estado: 'activos', tareas: '' });
	}
</script>

{#snippet estado(p: Pedido)}
	<span class="estado" >{ESTADOS_PEDIDO[p.estado]}</span>
	{#if p.urgente && (p.estado === 'nuevo' || p.estado === 'alguien_va')}
		<span class="urgente"><TriangleAlert size={14}/>Urgente</span>
	{/if}
{/snippet}

<div class="bandeja" class:abierto={!!elegido}>
	<div class="titulo">
		<h1>Pedidos de familias</h1>
		{#if linkRecorridoMaps}
			<a class="accion" href={linkRecorridoMaps} target="_blank" rel="noopener noreferrer"><Navigation size={16}/>Ruta ({paradasSeleccionadas.length || Math.min(10,pedidosConCoords.length)})</a>
		{/if}
	</div>
	<div class="espacio">
		<section aria-label="Lista de pedidos" class="lista">
			<div class="herramientas">
				<div class="buscar">
					<Search size={18}/><input type="search" placeholder="Buscar pedidos" aria-label="Buscar pedidos" bind:value={busqueda} />
					<button aria-label="Filtros" aria-expanded={filtros} class:marcado={filtrosActivos || filtros} onclick={() => filtros = !filtros}><SlidersHorizontal size={18}/>{filtrosActivos || ''}</button>
				</div>
				{#if filtros}
					<div class="opciones">
						<Select ariaLabel="Todas las zonas" value={data.filtros.zona || '__all'}
			items={[{ value: '__all', label: 'Todas las zonas' }, ...data.zonasDisponibles.map(z => ({ value: z.k, label: z.nombre }))]}
			onValueChange={value => aplicarFiltro({ zona: value === '__all' ? '' : value })} />
						<Select ariaLabel="Todas las categorías" value={data.filtros.categoria || '__all'}
			items={[{ value: '__all', label: 'Todas las categorías' }, ...data.categoriasDisponibles.map(value => ({ value, label: CATEGORIAS[value] }))]}
			onValueChange={value => aplicarFiltro({ categoria: value === '__all' ? '' : value })} />
						<button onclick={limpiar}>Limpiar filtros</button>
					</div>
				{/if}
				{#if data.filtros.tareas}
					<button class="chip-filtro" onclick={() => aplicarFiltro({ tareas: '' })}>
						<AlarmClock size={15}/>{data.filtros.tareas === 'vencidas' ? 'Con tareas vencidas' : 'Con tareas sin asignar'}<X size={15} aria-label="Quitar filtro"/>
					</button>
				{/if}
				<div class="orden">
					<Select ariaLabel="Estado de los pedidos" value={data.filtros.estado}
						class="w-auto bg-transparent px-0 text-sm font-semibold text-[#304568]"
						items={estadosFiltro} onValueChange={estado => aplicarFiltro({ estado })}/>
					<span>{busqueda ? visibles.length + ' resultados' : 'Urgentes primero'}</span>
				</div>
			</div>
			<div class="filas">
				{#each visibles as p (p.id)}
					<button class="fila" aria-current={actual?.id === p.id ? 'true' : undefined} onclick={() => seleccion = p.id}>
						<span class="linea">{@render estado(p)}<time>{tiempoRelativo(p.creado)}</time></span>
						<strong>{categoria(p)}</strong>
						<span class="ubicacion"><MapPin size={14}/>{zona(p)}</span>
						<span class="extracto">{p.descripcion}</span>
						{#if p.responsable}<span class="ubicacion"><UserRound size={14}/>{p.responsable}</span>{/if}
						{#if p.tareas.abiertas}
							<span class="ubicacion tareas-fila"><ClipboardList size={14}/>{p.tareas.abiertas} {p.tareas.abiertas === 1 ? 'tarea abierta' : 'tareas abiertas'}
								{#if p.tareas.vencidas}<b class="mal">· {p.tareas.vencidas} vencida{p.tareas.vencidas > 1 ? 's' : ''}</b>{/if}
								{#if p.tareas.sinAsignar}<b class="ojo">· {p.tareas.sinAsignar} sin asignar</b>{/if}
							</span>
						{/if}
						<span class="flecha"><ChevronRight size={17}/></span>
					</button>
				{:else}
					<div class="vacio"><Inbox size={28}/>Sin pedidos para mostrar<button onclick={limpiar}>Ver activos</button></div>
				{/each}
			</div>
		</section>
		{#if actual}
			{@const p = actual}
			{@const wa = p.telefonoContacto ? linkWhatsappTelefono(p.telefonoContacto) : null}
			{@const mapa = p.mapaUrl ?? (p.lat != null && p.lng != null ? armarLinkMaps(p.lat,p.lng) : null)}
			{@const historial = historiales[p.id]}
			{#key p.id}
			<article>
				<button class="volver" onclick={() => seleccion = null}><ArrowLeft size={18}/>Pedidos</button>
				<div class="detalle">
					<div class="linea">{@render estado(p)}<time><Clock3 size={14}/>{tiempoRelativo(p.creado)}</time></div>
					<h2>{categoria(p)} <small>#{p.id.slice(0,6)}</small></h2>
					<div class="ubicacion"><MapPin size={16}/>{zona(p)}{p.cantidadPersonas ? ' · ' + p.cantidadPersonas + ' personas' : ''}</div>
					<p class="descripcion">{p.descripcion}</p>
					{#if p.fuente}<p>Reportó {p.fuente}</p>{/if}
					<div class="asignacion">
						<div><UserRound size={18}/><div><small>Responsable</small><strong>{p.responsable || 'Sin asignar'}</strong></div></div>
						{#if p.puedeGestionar}
							<button class="accion" onclick={() => { estadoElegido = p.estado === 'nuevo' ? 'alguien_va' : p.estado; editando = true; }}>{p.estado === 'nuevo' && !p.responsable ? 'Asignar equipo' : 'Actualizar estado'}</button>
						{/if}
					</div>
					{#if p.notasCoordinacion}<h3>Notas de coordinación</h3><p>{p.notasCoordinacion}</p>{/if}
					<TareasPedido pedidoId={p.id} contexto={zona(p) + ' · ' + categoria(p)} />
					<h3>Contacto de la familia</h3>
					{#if p.puedeVerFamilia}
						<p>{p.nombreContacto}{p.telefonoContacto ? ' · ' + p.telefonoContacto : ''}</p>
						{#if p.direccion}<p>{p.direccion}</p>{/if}
						<div class="contactos">
							{#if p.telefonoContacto}<a href={'tel:' + p.telefonoContacto}><Phone size={16}/>Llamar</a>{/if}
							{#if wa}<a href={wa} target="_blank" rel="noopener noreferrer"><MessageCircle size={16}/>WhatsApp</a>{/if}
							{#if mapa}<a href={mapa} target="_blank" rel="noopener noreferrer"><Navigation size={16}/>Ubicación</a>{/if}
						</div>
						{#if p.lat != null && p.lng != null}<label class="linea"><input type="checkbox" checked={paradasSeleccionadas.includes(p.id)} onchange={() => alternarParada(p.id)}/>Sumar a ruta</label>{/if}
					{:else}<p class="linea"><Lock size={15}/>Contacto reservado a coordinación autorizada.</p>{/if}
					{#if p.puedeGestionar}
						<details ontoggle={e => { if (e.currentTarget.open) void verHistorial(p.id); }}>
							<summary><History size={18}/>Historial reciente<ChevronDown size={16}/></summary>
							{#if historial === 'cargando'}Cargando…
							{:else if historial === 'error'}<button onclick={() => verHistorial(p.id)}>Reintentar</button>
							{:else if historial}
								{#each historial as cambio}
									<div class="cambio"><strong>{cambio.estado ? ESTADOS_PEDIDO[cambio.estado] : 'Seguimiento'}{cambio.responsable ? ' · ' + cambio.responsable : ''}</strong>
									{#if cambio.motivo}<p>{cambio.motivo}</p>{/if}
									<small>{cambio.autor ?? 'Coordinación'} · {tiempoRelativo(cambio.creado)}</small></div>
								{:else}<p>Todavía no hay cambios registrados.</p>{/each}
							{/if}
						</details>
					{/if}
				</div>
			</article>
			{/key}
			<Dialog bind:open={editando} title={p.estado === 'nuevo' ? 'Asignar equipo' : 'Actualizar estado'} size="md">
<form
		method="POST"
		action="?/gestionar"
		class="grid gap-4"
		use:enhance={({ cancel }) => {
			if (guardando) return cancel();
			guardando = true;
			return async ({ update, result }) => {
				try {
					await update({ reset: false });
				} finally {
					guardando = false;
				}
				if (result.type === 'failure') toast.error(String(result.data?.error ?? 'Revisá los datos.'));
				if (result.type === 'success') {
					editando = false;
					if (historiales[p.id]) void verHistorial(p.id);
					toast.success('Estado del pedido actualizado.');
				}
			};
		}}
	>
		<input type="hidden" name="id" value={p.id} />

		<div class="grid gap-2.5 sm:grid-cols-2">
			<div class="grid gap-1 text-sm">Estado<Select name="estado" ariaLabel="Estado" bind:value={estadoElegido}
					items={Object.entries(ESTADOS_PEDIDO).map(([value, label]) => ({ value, label }))} /></div>

			<label class="grid gap-1 text-sm">Responsable<Input
				name="responsable"
				aria-label="Persona o equipo responsable"
				maxlength={120}
				required={estadoElegido === 'alguien_va'}
				value={p.responsable ?? ''}
				placeholder="Persona o equipo"
			/></label>
		</div>

		<label class="grid gap-1 text-sm">Notas internas<Textarea
			name="notasCoordinacion"
			aria-label="Notas internas de seguimiento"
			maxlength={1000}
			rows={2}
			value={p.notasCoordinacion ?? ''}
			placeholder="Qué se entregó o qué queda pendiente"
		/></label>

		{#if estadoElegido !== p.estado && (estadoElegido === 'resuelto' || estadoElegido === 'descartado')}
			{#if p.tareas.abiertas}
				<div class="grid gap-2 rounded-xl bg-[#fff6e5] p-3 text-sm text-[#7a4300]" role="status">
					<strong>{p.tareas.abiertas === 1 ? 'Queda 1 tarea abierta' : `Quedan ${p.tareas.abiertas} tareas abiertas`}.</strong>
					<span>Lo ideal es cerrarlas antes. Si cerrás el pedido igual, queda registrado como excepción.</span>
					<label class="flex min-h-11 items-center gap-3 font-medium"><input type="checkbox" name="cerrarConTareas" class="size-5 accent-[#4c6393]" required />Cerrar el pedido igual</label>
				</div>
			{/if}
			<label class="grid gap-1 text-sm">Motivo del cierre<Textarea name="motivo" aria-label="Motivo del cierre" placeholder="Motivo del cierre" maxlength={400} rows={2} required /></label>
		{/if}

		<div class="flex items-center justify-end gap-2">
			<Button
				type="button"
				variant="ghost"
				size="sm"
				onclick={() => (editando = false)}
			>
				Cancelar
			</Button>
			<Button type="submit" size="lg" class="flex-1 bg-[#4c6393] text-white hover:bg-[#3f5582]" pending={guardando}>Guardar cambios</Button>
		</div>
	</form>
			</Dialog>
		{:else}<div class="vacio sin-detalle">Seleccioná un pedido para ver el detalle.</div>{/if}
	</div>
</div>

<style>
	.bandeja{--azul:#4c6393;--borde:#dfe5ee;--gris:#62718a;display:flex;flex-direction:column;height:100%;font-size:14px;color:#202e46}
	.titulo,.linea,.ubicacion,.accion,.buscar,.orden,.asignacion,.asignacion>div,.contactos,.contactos a,summary,.volver,time,.urgente,.estado{display:flex;align-items:center;gap:9px}
	.titulo,.orden,.asignacion{justify-content:space-between}
	.titulo{margin-bottom:20px}
	h1,h2,h3,strong{font-weight:650}
	h1{font-size:clamp(24px,2vw,31px);letter-spacing:-.04em}
	.espacio{display:grid;grid-template-columns:35% minmax(0,1fr);min-height:0;flex:1;border:1px solid var(--borde);border-radius:18px;background:white;overflow:hidden;box-shadow:0 3px 12px #21365a05}
	.lista{display:flex;flex-direction:column;border-right:1px solid var(--borde);min-height:0}
	.herramientas{padding:20px 20px 0}
	.buscar{border:1px solid #d6deea;border-radius:11px;padding-left:12px;color:var(--gris)}
	.buscar:focus-within{border-color:var(--azul)}
	.buscar input{min-width:0;flex:1;outline:none}
	button,summary{cursor:pointer}
	.buscar button{height:42px;min-width:42px;display:flex;gap:4px;align-items:center;justify-content:center;border-left:1px solid var(--borde);border-radius:0 10px 10px 0}
	.marcado,.buscar button:hover,.contactos a:hover{background:#eef3fa;color:var(--azul)}
	.orden{font-size:12px;color:var(--gris);padding:5px 0}
	.opciones{display:grid;gap:8px;margin-top:10px}
	.opciones button,.vacio button{color:var(--azul);font-weight:600;padding:6px}
	.filas,article{overflow:auto;overscroll-behavior:contain;min-height:0}
	.fila{display:grid;position:relative;gap:6px;width:100%;padding:19px 21px;text-align:left;border-top:1px solid var(--borde)}
	.fila:hover{background:#f7f9fc}
	.fila[aria-current]{background:#eef3fc;box-shadow:inset 3px 0 var(--azul)}
	.fila strong{font-size:16px;letter-spacing:-.02em;padding-right:16px}
	.flecha{position:absolute;right:14px;top:48%;color:#8998b0}
	.extracto{display:-webkit-box;line-clamp:2;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere;color:#4c5d76;font-size:13px;line-height:1.55;margin-top:2px;padding-right:10px}
	.ubicacion,time,small{font-size:13px;color:var(--gris);gap:5px}
	time{margin-left:auto;font-size:12px}
	.estado,.urgente{font-size:12px;font-weight:600;gap:5px}
	.estado{color:var(--azul)}
	.estado:before{content:'';width:7px;height:7px;background:currentColor;border-radius:50%}
	.urgente{color:#ae352e;background:#fcebe8;padding:3px 8px;border-radius:6px}
	.detalle{padding:clamp(24px,3.1vw,52px);overflow-wrap:anywhere}
	h2{font-size:clamp(22px,2vw,30px);letter-spacing:-.035em;margin:14px 0 4px;line-height:1.2}
	.detalle .ubicacion{font-size:14px}
	.descripcion{margin:22px 0;font-size:16px;line-height:1.6;white-space:pre-line}
	.asignacion{background:#f3f6fb;padding:16px;border-radius:13px;flex-wrap:wrap;margin:24px 0}
	.asignacion>div{gap:12px}
	small{display:block;font-size:12px;margin-bottom:2px}
	.accion,.contactos a{font-weight:600;border-radius:10px;min-height:42px;padding:0 16px;font-size:14px;justify-content:center}
	.accion{color:white;background:var(--azul)}
	.accion:hover{background:#3f5582}
	h3{font-size:16px;margin:22px 0 6px;letter-spacing:-.02em}
	.contactos{flex-wrap:wrap;margin:14px 0}
	.contactos a{border:1px solid #d5deec;color:#3e5683}
	details{margin-top:24px;border-top:1px solid var(--borde)}
	summary{padding:18px 0;font-weight:600;list-style:none}
	summary::-webkit-details-marker{display:none}
	summary :global(svg:last-child){margin-left:auto}
	details[open] summary :global(svg:last-child){transform:rotate(180deg)}
	.cambio{border-left:2px solid #ced9ec;padding:0 12px;margin:0 0 14px}
	.chip-filtro{display:flex;align-items:center;gap:6px;margin-top:10px;min-height:40px;padding:0 12px;border-radius:999px;background:#fcebe8;color:#ae352e;font-weight:600;font-size:13px;cursor:pointer}
	.tareas-fila{flex-wrap:wrap}
	.tareas-fila b{font-weight:600}
	.tareas-fila .mal{color:#ae352e}
	.tareas-fila .ojo{color:#8a4b00}
	.vacio{display:grid;justify-items:center;align-content:center;gap:10px;color:var(--gris);padding:32px}
	.volver{display:none}
	@media(max-width:1000px){.espacio{grid-template-columns:40% minmax(0,1fr)}.herramientas,.fila{padding-inline:15px}}
	@media(max-width:740px){
		.bandeja{background:white}
		.titulo{padding:16px 18px 4px;margin:0}
		.espacio{display:flex;border:0;border-radius:0}
		.lista,article{width:100%;border:0}
		.abierto .lista,.abierto .titulo,.bandeja:not(.abierto) article,.sin-detalle{display:none}
		.fila[aria-current]{background:white;box-shadow:none}
		.fila,.detalle{padding:18px}
		.herramientas{padding:12px 18px 0}
		.buscar input{font-size:16px}
		.volver{display:flex;height:44px;margin-left:18px;color:var(--azul);font-weight:600}
		.detalle{padding-top:8px;padding-bottom:calc(24px + env(safe-area-inset-bottom))}
		.asignacion .accion{width:100%;margin-top:4px}
		.contactos a{flex:1}
		.titulo .accion{font-size:12px;padding:0 10px}
	}
</style>
