<script lang="ts">
	import { CATEGORIAS, esCategoria, puede, ROLES } from '#lib/features/permisos/permisos.js';
	import type { DatosInicio, DatosPanel } from '../panel.server';

	let { data }: { data: DatosPanel & DatosInicio } = $props();
</script>

<h1 class="text-2xl font-semibold tracking-tight">Hola, {data.usuario.nombre}</h1>

{#if data.accesos.length === 0}
	<p class="rounded-2xl border border-border p-4">
		Todavía no tenés permisos asignados. Pedile a un administrador que te mande una invitación.
	</p>
{:else}
	<section class="flex flex-col gap-2">
		<h2 class="font-medium">Tus permisos</h2>
		<ul class="flex flex-col gap-2">
			{#each data.accesos as a, i (i)}
				<li class="rounded-2xl border border-border p-4 text-sm">
					<p class="font-medium">{ROLES[a.rol].etiqueta}</p>
					<p class="text-muted">
						{a.zonaK ? (data.nombresZona[a.zonaK] ?? a.zonaK) : 'Todas las zonas'} · {esCategoria(a.categoria)
							? CATEGORIAS[a.categoria]
							: 'Todas las categorías'}
					</p>
				</li>
			{/each}
		</ul>
	</section>

	{#if puede(data.accesos, 'equipo.gestionar')}
		<a href="/panel/equipo" class="rounded-2xl border border-border p-4 font-medium">
			Equipo y permisos →
		</a>
	{/if}
{/if}
