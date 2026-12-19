<script lang="ts">
	import { ChevronRight, MapPin, PackageOpen } from '@lucide/svelte';
	import SelectorZona from '#lib/shared/SelectorZona.svelte';
	import type { DatosPublicosEmergencia, LugarPublico } from '../emergencia.server';

	let {
		lugares,
		zonas,
		ciudad = $bindable(''),
		abrir,
		verLugares
	}: {
		lugares: LugarPublico[];
		zonas: DatosPublicosEmergencia['zonas'];
		ciudad: string;
		abrir: (lugar: LugarPublico) => void;
		verLugares: () => void;
	} = $props();

	const opciones = $derived([
		{ id: '', nombre: 'Todas las ciudades', grupo: '' },
		...zonas.map((z) => ({
			id: z.k,
			grupo: z.grupo,
			nombre: z.grupo === 'Asunción' ? 'Asunción · ' + z.nombre : z.nombre
		}))
	]);
	import { onMount } from 'svelte';
	import { Dialog, Button } from '#lib/ui/index.js';
	import Producto from '#lib/features/donaciones/Producto.svelte';
	import { esPunto, medida } from '#lib/features/donaciones/inventario.js';
	const puntos = $derived(lugares.filter((l) => (!ciudad || l.zonaK === ciudad) && esPunto(l)));
	type Aporte = {
		id: string;
		punto: string;
		producto: string;
		unidad: string;
		cantidad: number;
		recibido: number;
		version: number;
	};
	let aportes = $state<Aporte[]>([]),
		actual = $state<Aporte>(),
		punto = $state<LugarPublico>();
	let producto = $state(''),
		unidad = $state(''),
		cantidad = $state<number>(),
		id = $state('');
	let abierto = $state(false),
		enviando = $state(false),
		cancelar = $state(false),
		listo = $state(false);
	let aviso = $state(''),
		error = $state('');
	const api = '/api/donaciones';
	async function cargar() {
		try {
			const res = await fetch(api, { cache: 'no-store' });
			if (!res.ok) throw new Error();
			aportes = await res.json();
			listo = true;
		} catch {
			listo = false;
		}
	}
	onMount(() => {
		void cargar();
	});
	function iniciar(l?: LugarPublico, a?: Aporte) {
		punto = l;
		actual = a;
		producto = a?.producto ?? '';
		unidad = a?.unidad ?? '';
		cantidad = a ? a.cantidad - a.recibido : undefined;
		id = a?.id ?? crypto.randomUUID();
		cancelar = false;
		aviso = '';
		error = '';
		abierto = true;
	}
	async function guardar(e: SubmitEvent) {
		e.preventDefault();
		if (enviando) return;
		enviando = true;
		error = '';
		const body = new FormData();
		for (const [k, v] of Object.entries({
			id,
			accion: cancelar ? 'cancelar' : actual ? 'editar' : 'ofrecer',
			punto: punto?.id ?? '',
			producto,
			unidad,
			cantidad,
			version: actual?.version ?? 0
		}))
			body.set(k, String(v));
		try {
			const res = await fetch(api, { method: 'POST', body });
			if (!res.ok) {
				error = await res.json();
				if (res.status === 409) {
					await cargar();
					aviso = error;
					abierto = false;
				}
				return;
			}
			aviso = cancelar
				? 'Cancelaste lo pendiente.'
				: actual
					? 'Cantidad actualizada.'
					: '¡Gracias! Mostrá el código al entregar tu aporte.';
			await cargar();
			abierto = false;
		} catch {
			error = 'No pudimos confirmar el cambio. Revisá tu conexión y reintentá.';
		} finally {
			enviando = false;
		}
	}
</script>

<Dialog
	bind:open={abierto}
	title={cancelar ? '¿Cancelar lo pendiente?' : actual ? 'Editar aporte' : 'Ofrecer una donación'}
	size="sm"
>
	<form class="grid gap-4 text-sm font-medium text-navy" onsubmit={guardar}>
		<div class="rounded-xl bg-[#eff3fa] p-3">
			<strong>{punto?.nombre ?? 'Punto de recepción'}</strong>
			{#if actual}<p>
					{actual.producto} · {actual.recibido} de {actual.cantidad}
					{actual.unidad} recibidos
				</p>
			{:else if punto}<p>{[punto.direccion, punto.horario].filter(Boolean).join(' · ')}</p>{/if}
		</div>
		{#if !cancelar}
			<Producto
				bind:producto
				bind:unidad
				bind:cantidad
				fijo={!!actual}
				etiqueta={actual ? 'Pendiente' : 'Cantidad'}
			/>
		{/if}
		{#if error}<p role="alert" class="text-red-800">{error}</p>{/if}
		<Button
			size="lg"
			fullWidth
			type="submit"
			variant={cancelar ? 'danger' : 'primary'}
			class={cancelar ? '' : 'bg-[#4c6393] text-white'}
			pending={enviando}
			disabled={!cancelar && (!producto || !unidad || !cantidad)}
		>
			{cancelar ? 'Sí, cancelar lo pendiente' : actual ? 'Guardar cambios' : 'Confirmar aporte'}
		</Button>
		{#if actual && !cancelar}
			<Button fullWidth variant="ghost" onclick={() => (cancelar = true)}>Cancelar aporte</Button>
		{:else}
			<Button
				fullWidth
				variant="ghost"
				onclick={() => (cancelar ? (cancelar = false) : (abierto = false))}
			>
				Volver
			</Button>
		{/if}
	</form>
</Dialog>

<section class="grid gap-4" aria-labelledby="titulo-donar">
	<header>
		<h2 id="titulo-donar" class="text-2xl font-bold tracking-tight text-navy">Dónde donar</h2>
		<p class="mt-1 text-sm leading-relaxed text-muted">
			Elegí un punto y confirmá el horario antes de ir.
		</p>
	</header>
	{#if aviso}<p role="status" class="text-sm font-medium text-navy">{aviso}</p>{/if}
	{#if !listo}
		<Button variant="outline" onclick={cargar}>Actualizar mis aportes</Button>
	{:else if aportes.length}
		<details class="rounded-2xl bg-[#eff3fa] px-4 text-navy" open={!!aviso}>
			<summary class="cursor-pointer py-3 font-semibold">
				Mis aportes en este dispositivo ({aportes.length})
			</summary>
			{#each aportes as a}
				{@const l = lugares.find((l) => l.id === a.punto)}
				<div class="grid gap-1 border-t border-[#d3dced] py-3 text-sm">
					<strong>{a.producto} · {medida(a.cantidad, a.unidad)} · #{a.id.slice(0, 6)}</strong>
					<span>{l?.nombre ?? 'Punto no disponible'} · {a.recibido} recibidos</span>
					{#if a.cantidad > a.recibido}
						<button
							class="min-h-11 cursor-pointer text-left font-semibold text-[#405580]"
							onclick={() => iniciar(l, a)}
						>
							Editar o cancelar · {a.cantidad - a.recibido} pendientes
						</button>
					{:else}<span>Entrega completa</span>{/if}
				</div>
			{/each}
		</details>
	{/if}
	<SelectorZona {opciones} valor={ciudad} alElegir={(id) => (ciudad = id)} />
	<div class="grid gap-3" aria-live="polite">
		{#each puntos as punto (punto.id)}
			<article class="grid gap-3 rounded-2xl border border-border p-4">
				<button
					class="flex min-h-14 cursor-pointer items-center gap-2 text-left"
					onclick={() => abrir(punto)}
				>
					<span class="grid min-w-0 flex-1 gap-1.5">
						<strong class="break-words text-base text-navy">{punto.nombre}</strong>
						{#if punto.queNecesitan}<span class="line-clamp-3 text-sm">{punto.queNecesitan}</span>{/if}
						<span class="text-sm text-muted">
							{[opciones.find((z) => z.id === punto.zonaK)?.nombre, punto.direccion, punto.horario]
								.filter(Boolean)
								.join(' · ')}
						</span>
						<span class="text-sm font-semibold text-[#4c6393]">Ver detalles</span>
					</span>
					<ChevronRight class="size-5 shrink-0 text-[#4c6393]" />
				</button>
				<Button
					size="lg"
					fullWidth
					class="bg-[#4c6393] text-white"
					disabled={!listo}
					onclick={() => iniciar(punto)}
				>
					Ofrecer donación
				</Button>
			</article>
		{:else}
			<div
				class="grid justify-items-center gap-3 rounded-2xl bg-[#eff3fa] px-5 py-6 text-center text-navy"
			>
				<PackageOpen class="size-8 text-[#4c6393]" />
				<strong>
					{ciudad
						? 'Todavía no hay puntos en esta ciudad.'
						: 'Todavía no hay puntos de donación publicados.'}
				</strong>
				{#if ciudad}
					<button
						class="min-h-11 cursor-pointer font-semibold text-[#405580]"
						onclick={() => (ciudad = '')}
					>
						Ver todas las ciudades
					</button>
				{/if}
			</div>
		{/each}
	</div>
	<button
		class="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-border font-semibold text-[#405580] hover:bg-[#eff3fa]"
		onclick={verLugares}
	>
		<MapPin class="size-5" />Ver otros lugares de ayuda
	</button>
</section>
