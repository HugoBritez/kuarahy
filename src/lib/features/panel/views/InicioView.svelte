<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { CATEGORIAS, esCategoria, puede, ROLES } from '#lib/features/permisos/permisos.js';
	import { tiempoRelativo } from '#lib/shared/coordenadas.js';
	import { Button, Dialog, Field, Input, toast } from '#lib/ui/index.js';
	import { PackageOpen, Inbox, Truck, Users, MapPin, RefreshCw, ChevronRight, ArrowUpRight, CircleCheck, ClipboardList, ShieldCheck, UserPlus, TriangleAlert, AlarmClock, UserRoundX } from '@lucide/svelte';
	import type { DatosInicio, DatosPanel } from '../panel.server';

	let { data }: { data: DatosPanel & DatosInicio } = $props();
	let guardandoSituacion = $state(false);
	let cifras = $state(false);
	let asignar = $state(false);
	let elegido = $state<DatosInicio['pendientes'][number]>();
	let guardando = $state(false);
	let error = $state('');
	let actualizando = $state(false);
	const verPedidos = $derived(puede(data.accesos, 'pedidos.ver'));
	const verVoluntarios = $derived(puede(data.accesos, 'voluntarios.ver'));
	const verLugares = $derived(puede(data.accesos, 'lugares.editar'));
	const resumen = $derived(data.resumen);
	const indicadores = $derived([
		{ mostrar: verPedidos, titulo: 'Pedidos nuevos', total: resumen.pedidosNuevos, icono: Inbox, url: '/panel/pedidos?estado=nuevo' },
		{ mostrar: verPedidos, titulo: 'En camino', total: resumen.pedidosEnCamino, icono: Truck, url: '/panel/pedidos?estado=alguien_va' },
		{ mostrar: verPedidos, titulo: 'Tareas vencidas', total: resumen.tareasVencidas, icono: AlarmClock, url: '/panel/pedidos?estado=todos&tareas=vencidas', alerta: resumen.tareasVencidas > 0 },
		{ mostrar: verPedidos, titulo: 'Tareas sin asignar', total: resumen.tareasSinAsignar, icono: UserRoundX, url: '/panel/pedidos?estado=todos&tareas=sin_asignar', alerta: resumen.tareasSinAsignar > 0 },
		{ mostrar: verVoluntarios, titulo: 'Por contactar', total: resumen.voluntariosPendientes, icono: Users, url: '/panel/voluntarios?estado=pendiente' },
		{ mostrar: verLugares, titulo: 'Por verificar', total: resumen.lugaresSinVerificar, icono: MapPin, url: '/panel/lugares?pendientes=1' }
	].filter(i => i.mostrar));
	async function actualizar() {
		actualizando = true;
		try { await invalidateAll(); toast.success('Resumen actualizado.'); }
		catch { toast.error('No se pudo actualizar el resumen.'); }
		finally { actualizando = false; }
	}
</script>

<div class="encabezado">
	<h1>Resumen</h1>
	<button disabled={actualizando} onclick={actualizar}><RefreshCw size={16} class={actualizando ? 'animate-spin' : ''}/>Actualizar</button>
</div>
{#if indicadores.length}
	<section class="indicadores" aria-label="Actividad de coordinación">
		{#each indicadores as i}
			<a href={i.url} class:alerta={'alerta' in i && i.alerta}>
				<div><i.icono size={19}/>{i.titulo}<ArrowUpRight size={15}/></div>
				<strong>{i.total}</strong>
			</a>
		{/each}
	</section>
{/if}
<div class="columnas" class:solo={!verPedidos}>
	{#if verPedidos}
		<section class="bloque">
			<div class="encabezado"><h2>Sin asignar</h2><a href="/panel/pedidos">Ver pedidos <ChevronRight size={16}/></a></div>
			{#each data.pendientes as p (p.id)}
				<div class="pedido">
					<a class="detalle" href={'/panel/pedidos?pedido=' + encodeURIComponent(p.id)}>
						<div class="meta">
							{#if p.urgente}<span><TriangleAlert size={14}/>Urgente</span>{/if}
							{p.zona} · {tiempoRelativo(p.creado)}
						</div>
						<h3>{esCategoria(p.categoria) ? CATEGORIAS[p.categoria] : p.categoria}</h3>
						<p>{p.descripcion}</p>
					</a>
					{#if p.gestionar}
						<button class="primario" onclick={() => { elegido = p; error = ''; asignar = true; }}><UserPlus size={16}/>Asignar</button>
					{/if}
				</div>
			{:else}
				<div class="vacio"><CircleCheck size={24}/>Todos los pedidos nuevos tienen responsable.</div>
			{/each}
		</section>
	{/if}
	<aside>
		<section class="bloque">
			<h2>Acciones rápidas</h2>
			{#if puede(data.accesos,'donaciones.ver')}<a href="/panel/donaciones"><PackageOpen/>Donaciones e inventario<ChevronRight/></a>{/if}
			{#if verVoluntarios}
				<a href="/panel/voluntarios?vehiculo=1"><Truck/>Buscar transporte<ChevronRight/></a>
				<a href="/panel/voluntarios?estado=pendiente"><Users/>Contactar voluntarios<ChevronRight/></a>
			{/if}
			{#if verLugares}<a href="/panel/lugares?pendientes=1"><MapPin/>Verificar lugares<ChevronRight/></a>
			{:else if puede(data.accesos,'lugares.ver_contactos') || puede(data.accesos,'grupos.editar')}<a href="/panel/lugares"><MapPin/>Consultar lugares<ChevronRight/></a>{/if}
			{#if puede(data.accesos,'equipo.gestionar')}<a href="/panel/equipo"><ShieldCheck/>Gestionar equipo<ChevronRight/></a>{/if}
			{#if puede(data.accesos,'situacion.editar')}<button onclick={() => { error = ''; cifras = true; }}><ClipboardList/>Actualizar cifras oficiales<ChevronRight/></button>{/if}
		</section>
		<details>
			<summary>Mis permisos y zonas</summary>
			{#each data.accesos as a}
				<p>{ROLES[a.rol].etiqueta} · {a.zonaK ? data.nombresZona[a.zonaK] : 'Todas las zonas'} · {esCategoria(a.categoria) ? CATEGORIAS[a.categoria] : 'Todas las categorías'}</p>
			{/each}
		</details>
	</aside>
</div>
<Dialog bind:open={asignar} title="Asignar pedido" size="sm">
	{#if elegido}
		<form method="POST" action="?/asignar" class="grid gap-4" use:enhance={({ cancel }) => {
			if (guardando) return cancel();
			guardando = true;
			error = '';
			return async ({ result, update }) => {
				guardando = false;
				if (result.type === 'success') {
					asignar = false;
					toast.success('Equipo asignado. El pedido pasó a En camino.');
					await update();
				} else error = result.type === 'failure' ? String(result.data?.error) : 'No se pudo asignar el pedido.';
			};
		}}>
			<input type="hidden" name="id" value={elegido.id}/>
			<p class="text-sm">{elegido.zona} · {elegido.descripcion}</p>
			<Field label="Persona o equipo responsable" required>
				{#snippet children({ id })}<Input {id} name="responsable" maxlength={120} required placeholder="Nombre del responsable"/>{/snippet}
			</Field>
			{#if error}<p role="alert" class="text-sm text-danger">{error}</p>{/if}
			<Button type="submit" size="lg" pending={guardando} class="bg-[#4c6393] text-white hover:bg-[#3f5582]">Confirmar salida</Button>
			<Button variant="ghost" type="button" onclick={() => asignar = false}>Cancelar</Button>
		</form>
	{/if}
</Dialog>
<Dialog bind:open={cifras} title="Cifras oficiales" size="md">
			<form
				method="POST"
				action="?/situacion"
				class="grid gap-3 sm:grid-cols-2"
				use:enhance={() => {
					guardandoSituacion = true;
					return async ({ update, result }) => {
						guardandoSituacion = false;
						if (result.type !== "success") { error = "Revisá los valores e intentá de nuevo."; return; }
						cifras = false;
						await update();
						if (result.type === 'success') toast.success('Cifras oficiales actualizadas.');
					};
				}}
			>
				<Field label="Familias evacuadas" required>
					{#snippet children({ id })}
						<Input
							{id}
							name="familias"
							type="number"
							min="0"
							value={data.situacionOficial?.familias ?? 0}
							required
						/>
					{/snippet}
				</Field>

				<Field label="Refugios activos" required>
					{#snippet children({ id })}
						<Input
							{id}
							name="refugios"
							type="number"
							min="0"
							value={data.situacionOficial?.refugios ?? 0}
							required
						/>
					{/snippet}
				</Field>

				<Field label="Fecha publicada" required>
					{#snippet children({ id })}
						<Input
							{id}
							name="fecha"
							value={data.situacionOficial?.fecha ?? ''}
							placeholder="Ej.: 18/12"
							required
						/>
					{/snippet}
				</Field>

				<Field label="Fuente oficial" required>
					{#snippet children({ id })}
						<Input
							{id}
							name="fuente"
							value={data.situacionOficial?.fuente ?? 'Portal Municipal de Emergencia'}
							required
						/>
					{/snippet}
				</Field>

				{#if error}
					<p class="text-xs text-danger sm:col-span-2" role="alert">{error}</p>
				{/if}

				<div class="sm:col-span-2">
					<Button type="submit" size="lg" fullWidth class="bg-[#4c6393] text-white hover:bg-[#3f5582]" pending={guardandoSituacion}>
						Guardar cifras
					</Button>
				</div>
			</form>
	<Button variant="ghost" fullWidth onclick={() => cifras = false}>Cancelar</Button>
</Dialog>
<style>
	.encabezado,.encabezado a,button,.indicadores div,.pedido,.meta,.meta span,aside a,.vacio{display:flex;align-items:center;gap:9px}
	.encabezado,.pedido{justify-content:space-between}
	h1,h2,h3{font-weight:650;letter-spacing:-.03em}
	h1{font-size:28px}
	h2{font-size:18px}
	h3{font-size:16px;margin:6px 0 3px}
	button,summary{cursor:pointer}
	button,.encabezado a,aside a{font-size:14px;font-weight:550;color:#405984;min-height:42px}
	.indicadores{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:14px}
	.indicadores a,.bloque{background:white;border:1px solid #dfe5ee;border-radius:16px;padding:20px}
	.indicadores div{font-size:14px;font-weight:550;color:#516581}
	.indicadores strong{display:block;font-size:32px;font-weight:650;line-height:1.1;margin-top:15px;font-variant-numeric:tabular-nums}
	.indicadores a:hover{border-color:#8da4cb}
	.indicadores a.alerta{border-color:#efc7c1;background:#fff8f7}
	.indicadores a.alerta strong{color:#ae352e}
	.indicadores :global(svg:last-child),aside :global(svg:last-child){margin-left:auto;color:#8190a7}
	.columnas{display:grid;grid-template-columns:minmax(0,1fr) 33%;align-items:start;gap:20px}
	.solo{grid-template-columns:1fr}
	.bloque{padding:12px 22px}
	.bloque>.encabezado,aside h2{padding:6px 0 14px}
	.pedido,aside a,aside button{border-top:1px solid #e7ebf2;padding:18px 0}
	.detalle{min-width:0;overflow-wrap:anywhere}
	.detalle:hover h3,.encabezado a:hover{text-decoration:underline}
	.meta,.vacio,details{font-size:13px;color:#61708a}
	.meta{flex-wrap:wrap;gap:6px}
	.meta span{color:#a7332a;background:#fcebe8;font-weight:600;font-size:12px;padding:3px 7px;border-radius:6px;gap:4px}
	.detalle p{font-size:14px;color:#53637c;display:-webkit-box;line-clamp:2;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
	.primario{flex-shrink:0;background:#4c6393;color:white;padding:0 15px;border-radius:10px}
	.primario:hover{background:#3f5582}
	aside a,aside button{width:100%;padding:14px 0;text-align:left;gap:11px;color:#344763}
	aside a:hover,aside button:hover{color:#4c6393;background:#f6f8fc}
	aside :global(svg){width:18px;height:18px;color:#4c6393;flex-shrink:0}
	details{padding:16px}
	details p{margin-top:10px}
	.vacio{padding:30px 0;border-top:1px solid #e7ebf2}
	@media(max-width:925px){.indicadores{grid-template-columns:1fr 1fr;gap:10px}.columnas{grid-template-columns:1fr}.indicadores a{padding:14px}.indicadores strong{font-size:26px;margin-top:9px}}
	@media(max-width:560px){.indicadores div{font-size:13px;gap:6px}.indicadores :global(svg:last-child){display:none}.bloque{padding:8px 15px}.pedido{flex-wrap:wrap}.primario{width:100%;justify-content:center}.encabezado a{font-size:13px}h1{font-size:25px}.detalle{width:100%}}
</style>
