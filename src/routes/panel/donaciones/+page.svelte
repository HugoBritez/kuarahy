<script lang="ts">
	import type { PageProps, PageData } from './$types';
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { Plus, PackageOpen, ChevronRight, ArrowLeft, Search, RefreshCw } from '@lucide/svelte';
	import { Button, Dialog, Input, Select } from '#lib/ui/index.js';
	import { puede } from '#lib/features/permisos/permisos.js';
	import { acciones, productos, hoy, medida } from '#lib/features/donaciones/inventario.js';
	import Producto from '#lib/features/donaciones/Producto.svelte';
	let { data }: PageProps = $props();
	type Lote = PageData['lotes'][number];
	type Oferta = PageData['pendientes'][number];
	let tab = $state('Pendientes'),
		filtro = $state('*'),
		busqueda = $state('');
	let abierto = $state(false),
		tipo = $state(''),
		lote = $state<Lote>(),
		oferta = $state<Oferta>(),
		id = $state('');
	let punto = $state(''),
		producto = $state(''),
		unidad = $state(''),
		cantidad = $state<number>(),
		pedido = $state(''),
		destino = $state('');
	let enviando = $state(false),
		mensaje = $state(''),
		aviso = $state('');
	const sitio = (id: string) => data.sitios.find((s) => s.id === id);
	const nombre = (id: string) => {
		const s = sitio(id);
		return [s?.nombre, s?.zona].filter(Boolean).join(' · ');
	};
	const gestionar = (id: string, categoria: string) =>
		puede(data.accesos, 'donaciones.gestionar', { zonaK: sitio(id)?.zonaK, categoria });
	const permitidos = (id: string) => Object.keys(productos).filter((k) => gestionar(id, productos[k]));
	const activos = $derived(data.sitios.filter((s) => s.activo && permitidos(s.id).length));
	const opciones = (lista: PageData['sitios']) =>
		lista.map((s) => ({ value: s.id, label: nombre(s.id) }));
	const zonas = $derived([...new Set(data.sitios.flatMap((s) => (s.zona ? [s.zona] : [])))]);
	const enFiltro = (id: string) =>
		filtro === '*' || id === filtro || 'zona:' + sitio(id)?.zona === filtro;
	const normal = (s: string) =>
		s
			.normalize('NFD')
			.replace(/\p{Diacritic}/gu, '')
			.toLowerCase();
	const coincide = (r: { punto: string; producto: string; id?: string }) =>
		enFiltro(r.punto) &&
		normal([r.producto, nombre(r.punto), r.id?.slice(0, 6)].join(' ')).includes(
			normal(busqueda.trim().replace(/^#/, ''))
		);
	const pendientes = $derived(data.pendientes.filter(coincide));
	const lotes = $derived(data.lotes.filter(coincide));
	const grupos = $derived.by(() => {
		const porProducto = new Map<string, Lote[]>();
		for (const l of lotes) {
			const k = JSON.stringify([l.punto, l.producto, l.unidad]);
			const filas = porProducto.get(k) ?? [];
			filas.push(l);
			porProducto.set(k, filas);
		}
		return [...porProducto.values()].map((filas) => {
			let fisico = 0,
				reserva = 0,
				disponible = 0;
			for (const r of filas) {
				fisico += r.fisico;
				reserva += r.reservado;
				if (!r.vence || r.vence >= hoy()) disponible += r.fisico - r.reservado;
			}
			return { filas, fisico, reserva, disponible };
		});
	});
	const opcionesLote = $derived(
		grupos.find((g) => g.filas.some((l) => l.lote === lote?.lote && l.punto === lote.punto))?.filas ?? []
	);
	const fecha = (iso: string) =>
		new Date(iso).toLocaleString('es-PY', {
			timeZone: 'America/Asuncion',
			day: 'numeric',
			month: 'short',
			hour: '2-digit',
			minute: '2-digit'
		});
	const reservas = $derived(data.reservas.filter((r) => r.punto === punto && r.lote === lote?.lote));
	const pedidos = $derived(data.pedidos.filter((p) => p.zonaK === sitio(punto)?.zonaK));
	const destinos = $derived(
		activos.filter((s) => s.id !== punto && gestionar(s.id, productos[producto]))
	);
	const reservado = $derived(tipo === 'liberar' || tipo === 'distribuir');
	const opcionesPedidos = $derived(
		reservado
			? reservas
					.filter((r) => tipo === 'liberar' || pedidos.some((p) => p.id === r.pedido))
					.map((r) => ({
						value: r.pedido!,
						label: '#' + r.pedido?.slice(0, 6) + ' · ' + r.n + ' ' + unidad
					}))
			: pedidos.map((p) => ({
					value: p.id,
					label: (p.urgente ? 'Urgente · ' : '') + p.categoria + ' · #' + p.id.slice(0, 6)
				}))
	);
	const max = $derived(
		oferta
			? oferta.cantidad - oferta.recibido
			: reservado
				? reservas.find((r) => r.pedido === pedido)?.n
				: lote && tipo !== 'sumar'
					? lote.fisico - lote.reservado
					: 999999
	);
	const vencido = $derived(!!lote?.vence && lote.vence < hoy());
	const operaciones = $derived.by(() => {
		const ops: string[] = [];
		if (!lote) return ops;
		if (lote.reservado) {
			if (!vencido && reservas.some((r) => pedidos.some((p) => p.id === r.pedido)))
				ops.push('distribuir');
			ops.push('liberar');
		}
		if (lote.fisico > lote.reservado) {
			if (!vencido) {
				if (pedidos.length) ops.push('reservar', 'entregar');
				if (destinos.length) ops.push('trasladar');
			}
			ops.push('perdida', 'restar');
		}
		return [...ops, 'sumar'];
	});
	function elegir(t: string) {
		tipo = t;
		pedido = '';
		destino = '';
		cantidad = oferta ? oferta.cantidad - oferta.recibido : undefined;
		mensaje = '';
		if (reservado && opcionesPedidos.length === 1) pedido = opcionesPedidos[0].value;
	}
	function iniciar(l?: Lote, a?: Oferta) {
		lote = l;
		oferta = a;
		id = crypto.randomUUID();
		aviso = '';
		punto =
			l?.punto ??
			a?.punto ??
			activos.find((s) => s.id === filtro)?.id ??
			(activos.length === 1 ? activos[0].id : '');
		producto = l?.producto ?? a?.producto ?? '';
		unidad = l?.unidad ?? a?.unidad ?? '';
		elegir(l ? '' : a ? 'recibir' : 'entrada');
		abierto = true;
	}
</script>

<svelte:head><title>Donaciones · Kuarahy</title></svelte:head>
<section class="grid min-w-0 gap-4">
	<header class="flex items-center justify-between gap-2">
		<h1 class="text-2xl font-bold tracking-tight sm:text-3xl">Donaciones</h1>
		{#if activos.length}<Button class="min-h-11 bg-[#4c6393] text-white" onclick={() => iniciar()}>
				<Plus />Entrada
			</Button>{/if}
	</header>
	<div class="flex gap-1 overflow-x-auto border-b border-[#d6deeb]">
		{#each ['Pendientes', 'Inventario', 'Historial'] as t}
			<button
				class="tab"
				aria-pressed={tab === t}
				onclick={() => {
					tab = t;
					busqueda = '';
					aviso = '';
				}}
			>
				{t}{#if t === 'Pendientes' && data.pendientes.length}
					<b>{data.pendientes.length}</b>{/if}
			</button>
		{/each}
	</div>
	<div class="grid min-w-0 gap-2 sm:grid-cols-2">
		<Select
			ariaLabel="Punto de acopio"
			items={[
				{ value: '*', label: 'Todos los puntos' },
				...zonas.map((z) => ({ value: 'zona:' + z, label: 'Toda la zona · ' + z })),
				...opciones(data.sitios)
			]}
			bind:value={filtro}
			class="bg-white"
		/>
		<div class="flex gap-2">
			<Input
				type="search"
				aria-label="Buscar"
				placeholder={tab === 'Pendientes' ? 'Producto o código' : 'Buscar producto'}
				bind:value={busqueda}
				class="bg-white"
			>
				{#snippet start()}<Search size={17} />{/snippet}
			</Input>
			<Button variant="outline" iconOnly aria-label="Actualizar" onclick={() => invalidateAll()}>
				<RefreshCw />
			</Button>
		</div>
	</div>
	{#if filtro.startsWith('zona:')}
		<details class="rounded-xl bg-white px-4 text-sm">
			<summary class="cursor-pointer py-3 font-semibold">Qué hace falta en {filtro.slice(5)}</summary>
			{#each data.sitios.filter((s) => s.activo && enFiltro(s.id) && s.queNecesitan) as s}
				<p class="pb-3"><strong>{s.nombre}</strong> · {s.queNecesitan}</p>
			{:else}<p class="pb-3">Todavía no se publicaron necesidades.</p>{/each}
		</details>
	{:else if filtro !== '*' && sitio(filtro)?.queNecesitan}
		<p class="text-sm"><strong>Hace falta</strong> · {sitio(filtro)?.queNecesitan}</p>
	{/if}
	{#if aviso}<p role="status" class="text-sm font-semibold text-[#405580]">{aviso}</p>{/if}
	<div class="min-w-0 divide-y divide-[#e1e6ef] rounded-2xl border border-[#e1e6ef] bg-white">
		{#if tab === 'Pendientes'}
			{#each pendientes as a}
				<article>
					<div>
						<strong>{a.producto} · {medida(a.cantidad - a.recibido, a.unidad)}</strong>
						<p>{nombre(a.punto)}</p>
						<small>
							#{a.id.slice(0, 6)} · {fecha(a.creado)}{a.recibido
								? ' · Ya llegaron ' + a.recibido + ' de ' + a.cantidad
								: ''}
						</small>
					</div>
					{#if gestionar(a.punto, a.categoria)}<Button
							variant="outline"
							class="min-h-11 text-[#405580]"
							onclick={() => {
								iniciar(undefined, a);
								if (!sitio(a.punto)?.activo) elegir('cancelar');
							}}
						>
							{sitio(a.punto)?.activo ? 'Recibir' : 'Cerrar'}
						</Button>{/if}
				</article>
			{:else}{@render vacio(
					'No hay donaciones pendientes',
					'Los aportes ofrecidos desde el mapa aparecen acá.'
				)}{/each}
		{:else if tab === 'Inventario'}
			{#each grupos as g}
				{@const l = g.filas[0]}
				<article>
					<div>
						<strong>
							{l.producto} · {medida(g.disponible, l.unidad)}
							{g.disponible === 1 ? 'disponible' : 'disponibles'}
						</strong>
						<p>{nombre(l.punto)}</p>
						<small>
							{g.fisico} en el punto · {g.reserva} en reserva{g.filas.length > 1
								? ' · ' + g.filas.length + ' lotes'
								: ''}
						</small>
						{#if l.vence}<p class:alerta={l.vence <= hoy()}>
								{l.vence < hoy()
									? 'Hay vencimientos desde'
									: g.filas.length > 1
										? 'Primer vencimiento'
										: 'Vence'} el {l.vence.split('-').reverse().join('/')}
							</p>{/if}
					</div>
					{#if gestionar(l.punto, l.categoria)}<Button
							variant="outline"
							class="min-h-11 text-[#405580]"
							onclick={() => iniciar(l)}
						>
							Gestionar<ChevronRight />
						</Button>{/if}
				</article>
			{:else}{@render vacio(
					'Sin existencias',
					'Confirmá un aporte o registrá una entrada directa.'
				)}{/each}
		{:else}
			{#each data.historial.filter(coincide) as h}
				<article>
					<div>
						<strong>{h.producto} · {medida(h.cantidad, h.unidad)}</strong>
						<p>
							{acciones[h.tipo]}{h.pedido ? ' · #' + h.pedido.slice(0, 6) : ''}{h.motivo !==
							acciones[h.tipo]
								? ' · ' + h.motivo
								: ''}
						</p>
						<small>{nombre(h.punto)}{h.actor ? ' · ' + h.actor : ''} · {fecha(h.creado)}</small>
					</div>
				</article>
			{:else}{@render vacio('Sin movimientos', 'Acá vas a ver los últimos 100 movimientos.')}{/each}
		{/if}
	</div>
</section>

{#snippet vacio(titulo: string, detalle: string)}
	<div class="grid justify-items-center gap-2 px-5 py-10 text-center">
		<PackageOpen class="mb-1 size-8 text-[#4c6393]" /><strong>{titulo}</strong>
		{#if busqueda || filtro !== '*'}<Button
				variant="ghost"
				onclick={() => {
					busqueda = '';
					filtro = '*';
				}}
			>
				Limpiar filtros
			</Button>
		{:else}<p class="text-sm text-muted">{detalle}</p>{/if}
	</div>
{/snippet}
<Dialog bind:open={abierto} title={acciones[tipo] ?? 'Gestionar lote'} size="sm">
	{#if oferta || lote}
		<div class="mb-4 rounded-xl bg-[#eff3fa] p-3 text-sm text-navy">
			<strong>{producto} · {nombre(punto)}</strong>
			<p>
				{oferta
					? oferta.cantidad - oferta.recibido + ' ' + unidad + ' pendientes'
					: lote
						? (vencido ? 0 : lote.fisico - lote.reservado) +
							' ' +
							unidad +
							' disponibles · ' +
							lote.reservado +
							' en reserva'
						: ''}
			</p>
		</div>
	{/if}
	{#if !tipo}
		{#if opcionesLote.length > 1 && lote}
			<div class="mb-3 grid gap-1.5 text-sm">
				<label for="lote">Lote</label>
				<Select
					id="lote"
					value={lote.lote}
					onValueChange={(v) => {
						const elegido = opcionesLote.find((l) => l.lote === v);
						if (elegido) iniciar(elegido);
					}}
					items={opcionesLote.map((l) => ({
						value: l.lote,
						description: l.vence && l.vence<hoy()?'Vencido':(l.fisico-l.reservado)+' disponibles · '+l.reservado+' en reserva',
						label:
							'#' +
							l.lote.slice(0, 6) +
							' · ' +
							l.fisico +
							' ' +
							l.unidad +
							(l.vence ? ' · ' + l.vence.split('-').reverse().join('/') : '')
					}))}
				/>
			</div>
		{/if}
		{#if vencido}<p class="alerta">Lote vencido. No se puede distribuir.</p>
		{:else if !pedidos.length}<p class="mb-2 text-sm text-muted">
				Para reservar o entregar necesitás un pedido activo en esta zona.
			</p>{/if}
		{#each operaciones as op}
			<button
				class="flex min-h-12 w-full cursor-pointer items-center justify-between border-b border-border text-sm font-semibold text-[#405580]"
				onclick={() => elegir(op)}
			>
				{acciones[op]}<ChevronRight size={17} />
			</button>
		{/each}
	{:else}
		<form
			method="POST"
			class="grid min-w-0 gap-4 text-sm font-medium text-navy"
			use:enhance={({ cancel }) => {
				if (enviando) {
					cancel();
					return;
				}
				enviando = true;
				return async ({ result, update }) => {
					enviando = false;
					if (result.type === 'success') {
						abierto = false;
						aviso = tipo === 'cancelar' ? 'Pendiente cancelado.' : 'Movimiento registrado.';
						tab = tipo === 'cancelar' ? 'Pendientes' : 'Inventario';
						busqueda = '';
						filtro = punto;
						await update();
					} else {
						mensaje =
							result.type === 'failure'
								? String(result.data?.mensaje)
								: 'No pudimos confirmar el movimiento. Reintentá.';
						if (result.status === 409) await invalidateAll();
					}
				};
			}}
		>
			{#each Object.entries( { id, tipo, punto, producto, unidad, pedido, destino, lote: lote?.lote ?? '', aporte: oferta?.id ?? '', version: lote?.version ?? oferta?.version ?? 0 } ) as [k, v]}
				<input type="hidden" name={k} value={v} />
			{/each}
			{#if tipo === 'entrada'}
				<div class="grid gap-1.5">
					<label for="punto">Punto de acopio</label>
					<Select
						id="punto"
						bind:value={punto}
						items={opciones(activos)}
						onValueChange={() => (producto = '')}
						placeholder="¿Dónde llegó?"
					/>
				</div>
			{:else if reservado || tipo === 'reservar' || tipo === 'entregar'}
				<div class="grid gap-1.5">
					<label for="pedido">Pedido</label>
					<Select
						id="pedido"
						bind:value={pedido}
						items={opcionesPedidos}
						placeholder="Elegí un pedido"
					/>
				</div>
			{:else if tipo === 'trasladar'}
				<div class="grid gap-1.5">
					<label for="destino">Enviar a</label><Select
						id="destino"
						items={opciones(destinos)}
						bind:value={destino}
					/>
				</div>
			{/if}
			{#if tipo === 'cancelar'}
				<p>Se cancelará solo lo que falta recibir. Lo que ya ingresó queda en el inventario.</p>
			{:else if punto}
				<Producto
					bind:producto
					bind:cantidad
					bind:unidad
					{max}
					lista={permitidos(punto)}
					fijo={tipo !== 'entrada'}
					etiqueta={oferta ? 'Recibido' : 'Cantidad'}
				/>
				{#if !lote}
					<details>
						<summary class="cursor-pointer py-2 text-[#405580]">Agregar vencimiento</summary><Input
							aria-label="Vencimiento"
							name="vence"
							type="date"
							min={hoy()}
						/>
					</details>
				{:else if ['perdida', 'restar', 'sumar'].includes(tipo)}
					<div class="grid gap-1.5">
						<label for="motivo">Motivo</label><Input
							required
							id="motivo"
							name="motivo"
							maxlength={100}
							placeholder="Sin datos personales"
						/>
					</div>
				{/if}
			{/if}
			 {#if cantidad && max && cantidad>max}
				<p role="alert" class="alerta">Podés registrar hasta {medida(max,unidad)}{lote?' de este lote':''}.</p>
			{/if}
			{#if mensaje}<p role="alert" class="alerta">{mensaje}</p>{/if}
			<div class="flex items-center gap-3">
				<Button
					variant="ghost"
					disabled={enviando}
					onclick={() =>
						lote
							? elegir('')
							: tipo === 'cancelar' && sitio(punto)?.activo
								? elegir('recibir')
								: (abierto = false)}
				>
					<ArrowLeft />{lote || tipo === 'cancelar' ? 'Volver' : 'Cancelar'}
				</Button>
				<Button
					class="min-h-12 flex-1 bg-[#4c6393] text-white"
					type="submit"
					pending={enviando}
					disabled={!producto ||
						!unidad ||
						!cantidad ||
						(!pedido && (reservado || tipo === 'reservar' || tipo === 'entregar')) ||
						(!destino && tipo === 'trasladar')}
				>
					{tipo === 'cancelar' ? 'Sí, cancelar' : 'Confirmar'}
				</Button>
			</div>
			{#if tipo === 'recibir'}<Button
					variant="ghost"
					fullWidth
					disabled={enviando}
					onclick={() => elegir('cancelar')}
				>
					Cancelar lo pendiente
				</Button>{/if}
		</form>
	{/if}
</Dialog>

<style>
	.tab {
		cursor: pointer;
		padding: 10px clamp(4px, 1.5vw, 16px);
		min-height: 46px;
		font-size: clamp(13px, 3.6vw, 15px);
		font-weight: 600;
		color: #57657b;
		border-bottom: 3px solid transparent;
		white-space: nowrap;
	}
	.tab[aria-pressed='true'] {
		color: #405580;
		border-color: #4c6393;
	}
	b {
		background: #e1e8f6;
		padding: 2px 6px;
		border-radius: 10px;
		font-size: 12px;
	}
	article {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 16px;
		gap: 10px;
		flex-wrap: wrap;
	}
	article div {
		min-width: 0;
		flex: 1 1 155px;
		overflow-wrap: anywhere;
	}
	article p,
	small {
		display: block;
		font-size: 14px;
		color: #566681;
		margin-top: 3px;
	}
	small {
		font-size: 13px;
	}
	.alerta {
		color: #9b3125;
	}
</style>
