<script lang="ts">
	import { hoyEnParaguay } from '../transporte.js';
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { CATEGORIAS, esCategoria } from '#lib/features/permisos/permisos.js';
	import { linkWhatsappTelefono, tiempoRelativo } from '#lib/shared/coordenadas.js';
	import { Button, Input, toast } from '#lib/ui/index.js';
	import { Select } from '#lib/ui/index.js';
	import { Lock, MessageCircle, Phone, Truck } from '@lucide/svelte';
	import { ESTADOS_VOLUNTARIO } from '../voluntarios';
	import type { DatosVoluntariosPanel } from '../voluntarios.server';

	let { data }: { data: DatosVoluntariosPanel } = $props();

	let editandoId = $state<string | null>(null);

	const nombreZona = $derived(Object.fromEntries(data.zonasDisponibles.map((z) => [z.k, z.nombre])));

	function aplicarFiltro(
		cambios: Partial<{ zona: string; categoria: string; estado: string; vehiculo: boolean }>
	) {
		const params = new URLSearchParams();
		const z = cambios.zona ?? data.filtros.zona;
		const c = cambios.categoria ?? data.filtros.categoria;
		const e = cambios.estado ?? data.filtros.estado;
		const v = cambios.vehiculo ?? data.filtros.vehiculo;
		if (z) params.set('zona', z);
		if (c) params.set('categoria', c);
		if (e) params.set('estado', e);
		if (v) params.set('vehiculo', '1');
		const qs = params.toString();
		void goto(`/panel/voluntarios${qs ? `?${qs}` : ''}`, { replace: true, reset: false });
	}

	function claseEstado(estado: string): string {
		if (estado === 'pendiente') return 'bg-[#f8ebd4] text-[#84450c]';
		if (estado === 'activo') return 'bg-[#e3f2e8] text-[#235335]';
		if (estado === 'contactado') return 'bg-[#e7edf8] text-[#263f6b]';
		return 'bg-default text-muted';
	}
</script>

<div>
	<h1 class="text-2xl font-extrabold tracking-tight text-navy">Voluntarios inscriptos</h1>
	<p class="text-xs text-muted sm:text-sm">
		Filtrados por tus zonas y categorías asignadas. La lectura de teléfonos y datos de transporte requiere permiso de
		contactos y queda registrada en auditoría.
	</p>
</div>

<!-- Filtros de alcance -->
<div class="grid gap-2.5 sm:grid-cols-3">
	<Select ariaLabel="Todas las zonas" value={data.filtros.zona || '__all'}
			items={[{ value: '__all', label: 'Todas las zonas' }, ...data.zonasDisponibles.map(z => ({ value: z.k, label: z.nombre }))]}
			onValueChange={value => aplicarFiltro({ zona: value === '__all' ? '' : value })} />

	<Select ariaLabel="Todas las categorías" value={data.filtros.categoria || '__all'}
			items={[{ value: '__all', label: 'Todas las categorías' }, ...data.categoriasDisponibles.map(value => ({ value, label: CATEGORIAS[value] }))]}
			onValueChange={value => aplicarFiltro({ categoria: value === '__all' ? '' : value })} />

	<Select ariaLabel="Todos los estados" value={data.filtros.estado || '__all'}
			items={[{ value: '__all', label: 'Todos los estados' }, ...Object.entries(ESTADOS_VOLUNTARIO).map(([value, label]) => ({ value, label }))]}
			onValueChange={value => aplicarFiltro({ estado: value === '__all' ? '' : value })} />
</div>

<label class="inline-flex w-fit cursor-pointer items-center gap-2 text-xs font-semibold text-navy select-none">
	<input
		type="checkbox"
		checked={data.filtros.vehiculo}
		onchange={(e) => aplicarFiltro({ vehiculo: e.currentTarget.checked })}
		class="size-4 accent-[#4c6393] rounded-xs"
	/>
	Mostrar solo voluntarios con vehículo disponible
</label>

{#if data.voluntarios.length === 0}
	<div class="rounded-2xl border border-border bg-surface p-6 text-center text-sm text-muted">
		No hay voluntarios inscriptos que coincidan con estos filtros en tu alcance.
	</div>
{:else}
	<div class="flex flex-col gap-2.5">
		{#each data.voluntarios as v (v.id)}
			{@const waUrl = v.telefono ? linkWhatsappTelefono(v.telefono) : null}
			<article class="flex flex-col gap-2.5 rounded-2xl border border-border bg-surface p-4 shadow-2xs">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<div class="flex flex-wrap items-center gap-1.5">
						<span class="rounded-full px-2.5 py-0.5 text-xs font-bold {claseEstado(v.estado)}">
							{ESTADOS_VOLUNTARIO[v.estado]}
						</span>

						<span class="rounded-full bg-background px-2.5 py-0.5 text-xs font-semibold text-navy">
							{nombreZona[v.zonaK] ?? v.zonaK}
						</span>

						{#if v.tieneVehiculo}
							<span
								class="inline-flex items-center gap-1 rounded-full bg-[#e3f2e8] px-2.5 py-0.5 text-xs font-bold text-[#235335]"
							>
								<Truck class="size-3.5" />
								Con vehículo
							</span>
						{/if}

						{#if v.disponibilidad}
							<span class="text-xs text-muted">· {v.disponibilidad}</span>
						{/if}
					</div>

					<span class="text-xs text-muted">{tiempoRelativo(v.creado)}</span>
				</div>

				<div class="flex flex-wrap items-center justify-between gap-2">
					<div>
						<h2 class="text-base font-bold text-navy">{v.nombre}</h2>
						{#if v.lugarNombre}
							<p class="text-xs text-muted">Se anotó desde: {v.lugarNombre}</p>
						{/if}
					</div>

					{#if v.puedeTelefono && v.telefono}
						<div class="flex flex-wrap items-center gap-1.5 text-xs">
							{#if waUrl}
								<a
									href={v.invitacion ? waUrl + '?text=' + encodeURIComponent('¡Hola! Te escribimos desde Kuarahy. Para sumarte a ' + v.grupoNombre + ', abrí esta invitación de WhatsApp: ' + v.invitacion) : waUrl}
									target="_blank"
									rel="noopener noreferrer"
									class="inline-flex items-center gap-1 rounded-full min-h-11 bg-[#4c6393] px-3 font-bold text-white hover:bg-[#3f5582]"
								>
									<MessageCircle class="size-3.5" />
									{v.invitacion ? 'Invitar por WhatsApp' : 'WhatsApp'}
								</a>
							{/if}
							<a
								href="tel:{v.telefono}"
								class="inline-flex items-center gap-1 rounded-full border border-border bg-white px-3 py-1.5 font-semibold text-navy"
							>
								<Phone class="size-3.5" />
								{v.telefono}
							</a>
						</div>
					{:else}
						<span class="inline-flex items-center gap-1 text-xs text-muted">
							<Lock class="size-3.5" />
							Teléfono oculto para tu rol
						</span>
					{/if}
				</div>

				<div class="flex flex-wrap gap-1.5">
					{#if v.grupoNombre}<span class="text-sm font-semibold text-[#4c6393]">Equipo · {v.grupoNombre}</span>{/if}
					{#each v.categorias as cat (cat)}
						<span class="rounded-full bg-[#e7edf8] px-2.5 py-0.5 text-[11px] font-semibold text-[#263f6b]">
							{esCategoria(cat) ? CATEGORIAS[cat] : cat}
						</span>
					{/each}
				</div>

				{#if v.transporte}
					{@const t = v.transporte}
					<details class="rounded-xl bg-field p-3 text-sm">
						<summary class="cursor-pointer font-semibold">Vehículo · {t.radioKm} km desde {t.origenRadio === 'zona' ? nombreZona[v.zonaK] : 'un punto marcado'}</summary>
						<div class="mt-2 grid gap-1 break-words">
							<p>Conductor: {t.conductor} · Chapa: {t.chapa}</p>
							<p>Licencia: {t.licencia} · Vencimiento: {t.vencimientoLicencia}</p>
							{#if t.vencimientoLicencia && t.vencimientoLicencia < hoyEnParaguay()}
								<strong class="text-danger">Licencia vencida</strong>
							{:else if t.licenciaDeclarada}
								<p>Habilitación declarada por el voluntario, pendiente de verificación.</p>
							{/if}
							<p>Centro del radio: {t.radioLat}, {t.radioLng}</p>
						</div>
					</details>
				{/if}

				{#if v.notas}
					<p class="border-l-2 border-[#4c6393] ps-2.5 text-xs text-muted">
						<strong>Notas:</strong> {v.notas}
					</p>
				{/if}

				{#if v.puedeEditar}
					{#if editandoId === v.id}
						<form
							method="POST"
							action="?/actualizar"
							class="flex flex-col gap-2 rounded-xl bg-background/70 p-3 sm:flex-row sm:items-center"
							use:enhance={() => {
								return async ({ update, result }) => {
									await update();
									if (result.type === 'success') {
										editandoId = null;
										toast.success('Voluntario actualizado.');
									} else toast.error(result.type === 'failure' ? String(result.data?.error) : 'No se pudo guardar.');
								};
							}}
						>
							<input type="hidden" name="id" value={v.id} />
							<input type="hidden" name="grupoId" value={v.grupoId ?? ''} />
							<Select name="estado" ariaLabel="Estado del voluntario" value={v.estado} class="sm:w-44" items={Object.entries(ESTADOS_VOLUNTARIO).filter(([k]) => k !== 'activo' || v.grupoId).map(([value, label]) => ({ value, label }))}/>
							<Input
								name="notas"
								value={v.notas ?? ''}
								placeholder="Equipo asignado o nota interna…"
								wrapperClass="flex-1"
							/>
							<div class="flex gap-1.5">
								<Button type="button" variant="ghost" size="sm" onclick={() => (editandoId = null)}>
									Cancelar
								</Button>
								<Button type="submit" size="sm">Guardar</Button>
							</div>
						</form>
					{:else}
						<div>
							<button
								type="button"
								onclick={() => (editandoId = v.id)}
								class="cursor-pointer text-xs font-bold text-[#4c6393] underline hover:text-navy"
							>
								Actualizar estado o nota
							</button>
						</div>
					{/if}
				{/if}
			</article>
		{/each}
	</div>
{/if}
