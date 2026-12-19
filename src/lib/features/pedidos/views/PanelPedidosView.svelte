<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { CATEGORIAS, esCategoria } from '#lib/features/permisos/permisos.js';
	import {
		armarLinkMaps,
		linkWhatsappTelefono,
		tiempoRelativo
	} from '#lib/shared/coordenadas.js';
	import { Button, Input, Textarea, toast } from '#lib/ui/index.js';
	import { fieldClass } from '#lib/ui/utils.js';
	import { ExternalLink, Lock, MessageCircle, Navigation, Phone, TriangleAlert } from '@lucide/svelte';
	import { ESTADOS_PEDIDO, type EstadoPedido } from '../pedidos';
	import type { DatosPedidosPanel } from '../pedidos.server';

	let {
		data,
		form
	}: {
		data: DatosPedidosPanel;
		form?: { accion?: string; error?: string } | null;
	} = $props();

	let paradasSeleccionadas = $state<string[]>([]);
	let editandoId = $state<string | null>(null);

	const nombreZona = $derived(Object.fromEntries(data.zonasDisponibles.map((z) => [z.k, z.nombre])));

	const PESTANAS_ESTADO: { valor: string; etiqueta: string }[] = [
		{ valor: 'activos', etiqueta: 'Activos' },
		{ valor: 'nuevo', etiqueta: 'Nuevo' },
		{ valor: 'alguien_va', etiqueta: 'Alguien va' },
		{ valor: 'resuelto', etiqueta: 'Resuelto' },
		{ valor: 'descartado', etiqueta: 'Descartado' },
		{ valor: 'todos', etiqueta: 'Todos' }
	];

	function claseEstadoBadge(estado: string): string {
		if (estado === 'nuevo') return 'bg-[#fdebe9] text-[#96251d] ring-1 ring-[#f2c2bd]';
		if (estado === 'alguien_va') return 'bg-[#e7edf8] text-[#263f6b] ring-1 ring-[#cbd8ef]';
		if (estado === 'resuelto') return 'bg-[#e3f2e8] text-[#235335] ring-1 ring-[#bfe0c9]';
		return 'bg-default text-muted';
	}

	function aplicarFiltro(cambios: Partial<{ estado: string; zona: string; categoria: string }>) {
		const params = new URLSearchParams();
		const est = cambios.estado ?? data.filtros.estado;
		const z = cambios.zona ?? data.filtros.zona;
		const c = cambios.categoria ?? data.filtros.categoria;
		if (est && est !== 'activos') params.set('estado', est);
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
</script>

<div class="flex flex-wrap items-end justify-between gap-3">
	<div>
		<h1 class="text-2xl font-extrabold tracking-tight text-navy">Pedidos privados de familias</h1>
		<p class="text-xs text-muted sm:text-sm">
			Solo ves las ciudades y categorías asignadas a tu rol. Toda lectura de contactos queda en
			auditoría.
		</p>
	</div>

	{#if linkRecorridoMaps}
		<a
			href={linkRecorridoMaps}
			target="_blank"
			rel="noopener noreferrer"
			class="press inline-flex min-h-10 items-center gap-2 rounded-full bg-[#376849] px-4 py-2 text-xs font-bold tracking-wider text-white uppercase shadow-2xs hover:bg-[#2c563b]"
		>
			<Navigation class="size-3.5" />
			{paradasSeleccionadas.length > 0
				? `Abrir ruta (${paradasSeleccionadas.length} paradas)`
				: `Hoja de ruta Maps (${Math.min(10, pedidosConCoords.length)})`}
		</a>
	{/if}
</div>

<!-- Pestañas de estado (Nuevo, Alguien va, Resuelto, Descartado) -->
<div class="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filtrar por estado">
	{#each PESTANAS_ESTADO as tab (tab.valor)}
		{@const activo = data.filtros.estado === tab.valor}
		{@const cuenta =
			tab.valor === 'activos'
				? data.resumenEstados.nuevo + data.resumenEstados.alguien_va
				: tab.valor === 'todos'
					? data.resumenEstados.nuevo +
						data.resumenEstados.alguien_va +
						data.resumenEstados.resuelto +
						data.resumenEstados.descartado
					: data.resumenEstados[tab.valor as EstadoPedido]}
		<button
			type="button"
			role="tab"
			aria-selected={activo}
			onclick={() => aplicarFiltro({ estado: tab.valor })}
			class="press cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors {activo
				? 'bg-[#4c6393] text-white shadow-2xs'
				: 'bg-surface text-navy ring-1 ring-border hover:bg-default/50'}"
		>
			{tab.etiqueta} ({cuenta})
		</button>
	{/each}
</div>

<!-- Filtros por zona y categoría dentro del alcance del rol -->
<div class="grid gap-2.5 sm:grid-cols-2">
	<select
		aria-label="Filtrar por zona"
		value={data.filtros.zona}
		onchange={(e) => aplicarFiltro({ zona: e.currentTarget.value })}
		class="{fieldClass} rounded-full bg-surface"
	>
		<option value="">Todas mis zonas ({data.zonasDisponibles.length})</option>
		{#each data.zonasDisponibles as z (z.k)}
			<option value={z.k}>{z.nombre} ({z.grupo})</option>
		{/each}
	</select>

	<select
		aria-label="Filtrar por categoría"
		value={data.filtros.categoria}
		onchange={(e) => aplicarFiltro({ categoria: e.currentTarget.value })}
		class="{fieldClass} rounded-full bg-surface"
	>
		<option value="">Todas mis categorías ({data.categoriasDisponibles.length})</option>
		{#each data.categoriasDisponibles as cat (cat)}
			<option value={cat}>{CATEGORIAS[cat]}</option>
		{/each}
	</select>
</div>

{#if form?.error}
	<p class="rounded-2xl bg-danger-soft p-3.5 text-xs text-danger-soft-foreground" role="alert">
		{form.error}
	</p>
{/if}

{#if data.pedidos.length === 0}
	<div class="rounded-2xl border border-border bg-surface p-6 text-center text-sm text-muted">
		No hay pedidos de familias en este estado dentro de tu alcance.
	</div>
{:else}
	<div class="flex flex-col gap-3">
		{#each data.pedidos as p (p.id)}
			{@const waUrl = p.telefonoContacto ? linkWhatsappTelefono(p.telefonoContacto) : null}
			{@const mapsPin =
				p.mapaUrl ?? (p.lat != null && p.lng != null ? armarLinkMaps(p.lat, p.lng) : null)}
			<article
				class="flex flex-col gap-3 rounded-2xl border bg-surface p-4 shadow-2xs {p.urgente &&
				(p.estado === 'nuevo' || p.estado === 'alguien_va')
					? 'border-[#e8a39d]'
					: 'border-border'}"
			>
				<div class="flex flex-wrap items-center justify-between gap-2">
					<div class="flex flex-wrap items-center gap-1.5">
						<span class="rounded-full px-2.5 py-0.5 text-xs font-bold {claseEstadoBadge(p.estado)}">
							{ESTADOS_PEDIDO[p.estado]}
						</span>

						{#if p.urgente}
							<span
								class="inline-flex items-center gap-1 rounded-full bg-danger px-2.5 py-0.5 text-xs font-bold text-white"
							>
								<TriangleAlert class="size-3" />
								Urgente
							</span>
						{/if}

						<span class="rounded-full bg-background px-2.5 py-0.5 text-xs font-semibold text-navy">
							{nombreZona[p.zonaK] ?? p.zonaK}
							{#if p.barrio}· {p.barrio}{/if}
						</span>

						<span class="rounded-full bg-background px-2.5 py-0.5 text-xs text-muted">
							{esCategoria(p.categoria) ? CATEGORIAS[p.categoria] : p.categoria}
						</span>
					</div>

					<div class="flex items-center gap-3 text-xs text-muted">
						{#if p.puedeVerFamilia && p.lat != null && p.lng != null}
							<label class="inline-flex cursor-pointer items-center gap-1.5 font-medium text-navy select-none">
								<input
									type="checkbox"
									checked={paradasSeleccionadas.includes(p.id)}
									onchange={() => alternarParada(p.id)}
									class="size-3.5 accent-[#376849] rounded-xs"
								/>
								Sumar a ruta
							</label>
						{/if}
						<span>{tiempoRelativo(p.creado)}</span>
					</div>
				</div>

				<p class="text-sm leading-relaxed text-foreground">{p.descripcion}</p>

				<div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
					{#if p.cantidadPersonas}
						<span><strong>Personas:</strong> ~{p.cantidadPersonas}</span>
					{/if}
					{#if p.fuente}
						<span><strong>Reportó:</strong> {p.fuente}</span>
					{/if}
					{#if p.responsable}
						<span class="font-semibold text-navy">
							<strong>Quién va:</strong> {p.responsable}
						</span>
					{/if}
				</div>

				<!-- Datos sensibles de la familia: solo si el rol tiene `familias.ver` -->
				{#if p.puedeVerFamilia}
					<div class="flex flex-col gap-2 rounded-xl bg-background/80 p-3 text-xs">
						<div class="flex flex-wrap items-center justify-between gap-2">
							<div>
								<p class="font-bold text-navy">{p.nombreContacto}</p>
								{#if p.direccion}
									<p class="text-muted">{p.direccion}</p>
								{/if}
							</div>

							<div class="flex flex-wrap items-center gap-1.5">
								{#if waUrl}
									<a
										href={waUrl}
										target="_blank"
										rel="noopener noreferrer"
										class="inline-flex items-center gap-1 rounded-full bg-[#376849] px-3 py-1.5 font-bold text-white hover:bg-[#2c563b]"
									>
										<MessageCircle class="size-3.5" />
										WhatsApp
									</a>
								{/if}
								{#if p.telefonoContacto}
									<a
										href="tel:{p.telefonoContacto}"
										class="inline-flex items-center gap-1 rounded-full border border-border bg-white px-3 py-1.5 font-semibold text-navy hover:bg-default/40"
									>
										<Phone class="size-3.5" />
										{p.telefonoContacto}
									</a>
								{/if}
								{#if mapsPin}
									<a
										href={mapsPin}
										target="_blank"
										rel="noopener noreferrer"
										class="inline-flex items-center gap-1 rounded-full border border-[#4c6393] bg-white px-3 py-1.5 font-semibold text-[#4c6393] hover:bg-[#e7edf8]"
									>
										Ubicación Maps
										<ExternalLink class="size-3" />
									</a>
								{/if}
							</div>
						</div>
					</div>
				{:else}
					<p class="inline-flex items-center gap-1.5 rounded-xl bg-background px-3 py-2 text-xs text-muted">
						<Lock class="size-3.5 shrink-0" />
						Tu rol permite seguimiento operativo sin mostrar teléfono ni domicilio exacto.
					</p>
				{/if}

				{#if p.notasCoordinacion}
					<p class="border-l-2 border-[#4c6393] ps-3 text-xs text-foreground/85">
						<strong>Notas de coordinación:</strong> {p.notasCoordinacion}
					</p>
				{/if}

				<!-- Gestión de estado y asignación (`pedidos.gestionar`) -->
				{#if p.puedeGestionar}
					{#if editandoId === p.id}
						<form
							method="POST"
							action="?/gestionar"
							class="flex flex-col gap-2.5 rounded-xl border border-border bg-background/60 p-3"
							use:enhance={() => {
								return async ({ update, result }) => {
									await update();
									if (result.type === 'success') {
										editandoId = null;
										toast.success('Estado del pedido actualizado.');
									}
								};
							}}
						>
							<input type="hidden" name="id" value={p.id} />

							<div class="grid gap-2.5 sm:grid-cols-2">
								<select name="estado" value={p.estado} class={fieldClass}>
									{#each Object.entries(ESTADOS_PEDIDO) as [k, et] (k)}
										<option value={k}>{et}</option>
									{/each}
								</select>

								<Input
									name="responsable"
									value={p.responsable ?? ''}
									placeholder="¿Quién va / qué equipo lo toma?"
								/>
							</div>

							<Textarea
								name="notasCoordinacion"
								rows={2}
								value={p.notasCoordinacion ?? ''}
								placeholder="Notas internas de seguimiento (qué se entregó, qué falta, motivos…)"
							/>

							<div class="flex justify-end gap-2">
								<Button
									type="button"
									variant="ghost"
									size="sm"
									onclick={() => (editandoId = null)}
								>
									Cancelar
								</Button>
								<Button type="submit" size="sm">Guardar seguimiento</Button>
							</div>
						</form>
					{:else}
						<div class="flex flex-wrap items-center justify-between gap-2 pt-1">
							<button
								type="button"
								onclick={() => (editandoId = p.id)}
								class="cursor-pointer rounded-full border border-[#4c6393] px-3.5 py-1.5 text-xs font-bold text-navy hover:bg-background"
							>
								Cambiar estado / asignar equipo
							</button>

							{#if p.estado !== 'resuelto'}
								<form
									method="POST"
									action="?/gestionar"
									use:enhance={() => {
										return async ({ update, result }) => {
											await update();
											if (result.type === 'success') toast.success('Pedido marcado como Resuelto.');
										};
									}}
								>
									<input type="hidden" name="id" value={p.id} />
									<input type="hidden" name="estado" value="resuelto" />
									<input type="hidden" name="responsable" value={p.responsable ?? ''} />
									<input
										type="hidden"
										name="notasCoordinacion"
										value={p.notasCoordinacion ?? ''}
									/>
									<button
										type="submit"
										class="cursor-pointer text-xs font-bold text-[#376849] underline hover:text-navy"
									>
										Marcar Resuelto
									</button>
								</form>
							{/if}
						</div>
					{/if}
				{/if}
			</article>
		{/each}
	</div>
{/if}
