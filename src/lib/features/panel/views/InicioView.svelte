<script lang="ts">
	import { enhance } from '$app/forms';
	import { CATEGORIAS, esCategoria, puede, ROLES } from '#lib/features/permisos/permisos.js';
	import { formatoNumero } from '#lib/shared/coordenadas.js';
	import { Button, Field, Input, toast } from '#lib/ui/index.js';
	import type { DatosInicio, DatosPanel } from '../panel.server';

	let {
		data,
		form
	}: {
		data: DatosPanel & DatosInicio;
		form?: { accion?: string; error?: string; ok?: boolean } | null;
	} = $props();

	let guardandoSituacion = $state(false);
</script>

<div class="flex flex-col gap-1">
	<h1 class="text-2xl font-extrabold tracking-tight text-navy">Hola, {data.usuario.nombre}</h1>
	<p class="text-sm text-muted">
		Todo lo que ves en este panel está filtrado según tu rol, tus zonas y tus categorías asignadas.
	</p>
</div>

{#if data.accesos.length === 0}
	<p class="rounded-2xl border border-border bg-surface p-5 text-sm">
		Todavía no tenés permisos asignados. Pedile a un administrador que te mande una invitación con
		tu zona o categoría.
	</p>
{:else}
	<!-- Tarjetas operativas de acceso rápido según rol -->
	<section aria-label="Resumen operativo en tu alcance" class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
		{#if puede(data.accesos, 'pedidos.ver')}
			<a
				href="/panel/pedidos"
				class="press flex flex-col justify-between gap-2 rounded-2xl border border-border bg-surface p-4 shadow-2xs hover:border-[#4c6393]"
			>
				<span class="text-xs font-bold tracking-wider text-danger uppercase">
					Pedidos de familias
				</span>
				<div>
					<p class="text-3xl font-extrabold text-navy tabular-nums">
						{formatoNumero(data.resumen.pedidosNuevos)}
					</p>
					<p class="text-xs text-muted">
						nuevos · {formatoNumero(data.resumen.pedidosEnCamino)} con alguien en camino
					</p>
				</div>
				<span class="text-xs font-bold text-[#4c6393]">Abrir hoja de ruta →</span>
			</a>
		{/if}

		{#if puede(data.accesos, 'voluntarios.ver')}
			<a
				href="/panel/voluntarios"
				class="press flex flex-col justify-between gap-2 rounded-2xl border border-border bg-surface p-4 shadow-2xs hover:border-[#4c6393]"
			>
				<span class="text-xs font-bold tracking-wider text-[#376849] uppercase">Voluntarios</span>
				<div>
					<p class="text-3xl font-extrabold text-navy tabular-nums">
						{formatoNumero(data.resumen.voluntariosPendientes)}
					</p>
					<p class="text-xs text-muted">
						por contactar · {formatoNumero(data.resumen.voluntariosTotal)} anotados en tu alcance
					</p>
				</div>
				<span class="text-xs font-bold text-[#4c6393]">Ver voluntarios →</span>
			</a>
		{/if}

		{#if puede(data.accesos, 'lugares.editar') || puede(data.accesos, 'lugares.ver_contactos')}
			<a
				href="/panel/lugares"
				class="press flex flex-col justify-between gap-2 rounded-2xl border border-border bg-surface p-4 shadow-2xs hover:border-[#4c6393]"
			>
				<span class="text-xs font-bold tracking-wider text-[#4c6393] uppercase">
					Lugares públicos
				</span>
				<div>
					<p class="text-3xl font-extrabold text-navy tabular-nums">
						{formatoNumero(data.resumen.lugaresSinVerificar)}
					</p>
					<p class="text-xs text-muted">lugares pendientes de verificación</p>
				</div>
				<span class="text-xs font-bold text-[#4c6393]">Verificar y gestionar →</span>
			</a>
		{/if}

		{#if puede(data.accesos, 'equipo.gestionar')}
			<a
				href="/panel/equipo"
				class="press flex flex-col justify-between gap-2 rounded-2xl border border-border bg-surface p-4 shadow-2xs hover:border-[#4c6393]"
			>
				<span class="text-xs font-bold tracking-wider text-muted uppercase">Administración</span>
				<div>
					<p class="text-lg font-extrabold text-navy">Equipo y permisos</p>
					<p class="text-xs text-muted">Invitaciones por zona y categoría</p>
				</div>
				<span class="text-xs font-bold text-[#4c6393]">Gestionar equipo →</span>
			</a>
		{/if}
	</section>

	<!-- Asignaciones de la persona -->
	<section class="flex flex-col gap-2.5">
		<h2 class="text-sm font-bold text-navy">Tu alcance activo</h2>
		<ul class="grid gap-2 sm:grid-cols-2">
			{#each data.accesos as a, i (i)}
				<li class="rounded-2xl border border-border bg-surface p-4 text-sm">
					<p class="font-bold text-navy">{ROLES[a.rol].etiqueta}</p>
					<p class="mt-0.5 text-xs text-muted">
						{a.zonaK ? (data.nombresZona[a.zonaK] ?? a.zonaK) : 'Todas las zonas'} ·
						{esCategoria(a.categoria) ? CATEGORIAS[a.categoria] : 'Todas las categorías'}
					</p>
				</li>
			{/each}
		</ul>
	</section>

	<!-- Editor de cifras oficiales de cabecera si el rol tiene `situacion.editar` -->
	{#if puede(data.accesos, 'situacion.editar')}
		<section class="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 sm:p-5">
			<div>
				<h2 class="text-base font-bold text-navy">Cifras oficiales de la cabecera pública</h2>
				<p class="text-xs text-muted">
					Se muestran en la tarjeta destacada de la portada y actualizan el caché del borde.
				</p>
			</div>

			<form
				method="POST"
				action="?/situacion"
				class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
				use:enhance={() => {
					guardandoSituacion = true;
					return async ({ update, result }) => {
						guardandoSituacion = false;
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

				{#if form?.accion === 'situacion' && form.error}
					<p class="text-xs text-danger sm:col-span-2 lg:col-span-4" role="alert">{form.error}</p>
				{/if}

				<div class="sm:col-span-2 lg:col-span-4">
					<Button type="submit" size="sm" pending={guardandoSituacion}>
						Actualizar cabecera pública
					</Button>
				</div>
			</form>
		</section>
	{/if}
{/if}
