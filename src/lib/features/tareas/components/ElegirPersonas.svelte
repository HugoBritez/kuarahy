<script lang="ts">
	import { Check } from '@lucide/svelte';
	import type { DatosTareasPedido } from '../tareas.server';

	type Miembro = DatosTareasPedido['equipos'][number]['miembros'][number];

	let {
		miembros,
		elegidas = $bindable([]),
		yaAsignadas = [],
		unaSola = false
	}: {
		miembros: Miembro[];
		elegidas: string[];
		/** Personas que ya están en la tarea: se muestran pero no se pueden volver a elegir. */
		yaAsignadas?: string[];
		unaSola?: boolean;
	} = $props();

	const libres = $derived(miembros.filter((m) => !yaAsignadas.includes(m.id)));
	const disponibles = $derived(libres.filter((m) => m.disponible));

	function alternar(id: string) {
		if (unaSola) elegidas = elegidas[0] === id ? [] : [id];
		else elegidas = elegidas.includes(id) ? elegidas.filter((x) => x !== id) : [...elegidas, id];
	}
</script>

{#if !miembros.length}
	<p class="vacio">Este equipo todavía no tiene integrantes confirmados. Confirmalos en Lugares → Equipos.</p>
{:else}
	<div class="cabecera">
		<span aria-live="polite">{unaSola ? (elegidas.length ? '1 persona elegida' : 'Elegí una persona') : `${elegidas.length} ${elegidas.length === 1 ? 'persona elegida' : 'personas elegidas'} de ${libres.length}`}</span>
		{#if !unaSola && disponibles.length > 0 && disponibles.some((m) => !elegidas.includes(m.id))}
			<button type="button" onclick={() => (elegidas = [...new Set([...elegidas, ...disponibles.map((m) => m.id)])])}>Elegir disponibles ({disponibles.length})</button>
		{/if}
	</div>
	<ul>
		{#each miembros as m (m.id)}
			{@const asignada = yaAsignadas.includes(m.id)}
			{@const marcada = elegidas.includes(m.id)}
			<li>
				<button type="button" class="persona" aria-pressed={marcada} disabled={asignada} onclick={() => alternar(m.id)}>
					<span class="marca" class:marcada aria-hidden="true">{#if marcada || asignada}<Check size={16} />{/if}</span>
					<span class="datos">
						<strong>{m.nombre}</strong>
						<small>
							{#if asignada}Ya está en esta tarea
							{:else}
								<span class:ok={m.disponible}>{m.disponible ? 'Disponible: ' + m.disponibilidad : m.disponibilidad === 'No disponible' ? 'Dijo que no está disponible' : 'No dijo su horario'}</span>
								{#if m.tareasAbiertas}· {m.tareasAbiertas === 1 ? 'Ya tiene 1 tarea' : `Ya tiene ${m.tareasAbiertas} tareas`}{/if}
							{/if}
						</small>
					</span>
				</button>
			</li>
		{/each}
	</ul>
	<p class="nota">Confirmá la disponibilidad antes de salir.</p>
{/if}

<style>
	.cabecera{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:13px;color:#4c5d76;margin-bottom:6px}
	.cabecera button{color:#4c6393;font-weight:600;min-height:44px;padding:0 4px;cursor:pointer}
	ul{display:grid;gap:6px}
	.persona{display:flex;align-items:center;gap:12px;width:100%;min-height:56px;padding:8px 12px;border:1px solid #dfe5ee;border-radius:12px;text-align:left;cursor:pointer;background:white}
	.persona[aria-pressed='true']{border-color:#4c6393;background:#eef3fc}
	.persona:disabled{cursor:default;background:#f6f7fa;color:#62718a}
	.marca{display:grid;place-items:center;flex:none;width:24px;height:24px;border:2px solid #9fb0cb;border-radius:7px;color:white}
	.marca.marcada{background:#4c6393;border-color:#4c6393}
	.persona:disabled .marca{background:#c5cfdf;border-color:#c5cfdf}
	.datos{display:grid;gap:2px;min-width:0}
	strong{font-size:15px;font-weight:600;overflow-wrap:anywhere}
	small{font-size:13px;color:#62718a}
	.ok{color:#405580;font-weight:550}
	.vacio,.nota{font-size:13px;color:#62718a}
	.nota{margin-top:6px}
</style>
