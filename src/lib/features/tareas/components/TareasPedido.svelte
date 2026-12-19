<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { Button, Skeleton } from '#lib/ui/index.js';
	import { AlarmClock, ChevronRight, CircleAlert, ClipboardList, Plus, RefreshCw, Users } from '@lucide/svelte';
	import EstadoTarea from './EstadoTarea.svelte';
	import TareaDetalle from './TareaDetalle.svelte';
	import TareaEditor from './TareaEditor.svelte';
	import { ESTADOS_PARTICIPACION, formatearLimite } from '../tareas';
	import type { DatosTareasPedido, TareaPanel } from '../tareas.server';

	let { pedidoId, contexto }: { pedidoId: string; contexto: string } = $props();

	let datos = $state<DatosTareasPedido | null>(null);
	let error = $state('');
	let cargando = $state(false);
	let editor = $state(false);
	let editando = $state<TareaPanel | null>(null);
	let detalle = $state(false);
	let elegidaId = $state<string | null>(null);

	const elegida = $derived(datos?.tareas.find((t) => t.id === elegidaId) ?? null);

	async function cargar() {
		cargando = true;
		error = '';
		try {
			const res = await fetch(`/panel/pedidos/${encodeURIComponent(pedidoId)}/tareas`, { cache: 'no-store' });
			if (!res.ok) throw new Error(String(res.status));
			datos = await res.json();
		} catch {
			error = 'No pudimos cargar las tareas. Revisá tu conexión.';
		} finally {
			cargando = false;
		}
	}

	$effect(() => {
		void pedidoId;
		datos = null;
		cargar();
	});

	async function alCambiar() {
		await cargar();
		// Actualiza los contadores de la bandeja y el aviso de cierre del pedido.
		void invalidateAll();
	}

	const grupos = $derived.by(() => {
		const t = datos?.tareas ?? [];
		return [
			{ clave: 'pendientes', titulo: 'Pendientes', tareas: t.filter((x) => x.fase === 'pendiente') },
			{ clave: 'curso', titulo: 'En curso', tareas: t.filter((x) => x.fase === 'en_curso') },
			{ clave: 'terminadas', titulo: 'Terminadas', tareas: t.filter((x) => x.fase === 'para_verificar' || x.fase === 'cerrada' || x.fase === 'cancelada') }
		];
	});

	function resumenPersonas(t: TareaPanel) {
		if (!t.personas.length) return 'Sin personas';
		const cuenta = new Map<string, number>();
		for (const p of t.personas) cuenta.set(p.estado, (cuenta.get(p.estado) ?? 0) + 1);
		return [...cuenta].map(([e, n]) => `${n} ${ESTADOS_PARTICIPACION[e as keyof typeof ESTADOS_PARTICIPACION].toLowerCase()}`).join(' · ');
	}

	function abrir(t: TareaPanel) {
		elegidaId = t.id;
		detalle = true;
	}
	function crear() {
		editando = null;
		editor = true;
	}
</script>

<section class="tareas" aria-labelledby="titulo-tareas">
	<div class="encabezado">
		<h3 id="titulo-tareas"><ClipboardList size={18} />Tareas{datos?.tareas.length ? ` (${datos.tareas.length})` : ''}</h3>
		{#if datos?.gestionar}
			<Button size="md" class="bg-[#4c6393] text-white hover:bg-[#3f5582] min-h-11" onclick={crear}><Plus />Crear tarea</Button>
		{/if}
	</div>

	{#if datos && datos.tareas.length}
		<p class="resumen">
			<Users size={15} />{datos.resumen.colaboradores === 1 ? '1 persona colaborando' : `${datos.resumen.colaboradores} personas colaborando`}
			{#if datos.resumen.abiertas}<span>· {datos.resumen.abiertas} {datos.resumen.abiertas === 1 ? 'abierta' : 'abiertas'}</span>{/if}
		</p>
	{/if}

	{#if error}
		<div class="aviso-error" role="alert"><span>{error}</span><button type="button" onclick={cargar}><RefreshCw size={15} />Reintentar</button></div>
	{:else if !datos}
		<div class="grid gap-2" aria-label="Cargando tareas"><Skeleton class="h-16 rounded-xl" /><Skeleton class="h-16 rounded-xl" /></div>
	{:else if !datos.tareas.length}
		<div class="vacio">
			<p>Todavía no hay tareas en este pedido.</p>
			{#if datos.gestionar}<p>Creá una para repartir el trabajo entre voluntarios.</p>{/if}
		</div>
	{:else}
		{#each grupos as g (g.clave)}
			{#if g.tareas.length}
				<div class="grupo">
					<h4>{g.titulo} <span>{g.tareas.length}</span></h4>
					{#each g.tareas as t (t.id)}
						<button type="button" class="tarea" class:atencion={!!t.atencion} onclick={() => abrir(t)}>
							<span class="linea"><EstadoTarea fase={t.fase} />
								{#if t.prioridad === 'urgente'}<span class="prio urgente">Urgente</span>{:else if t.prioridad === 'alta'}<span class="prio">Alta</span>{/if}
							</span>
							<strong>{t.titulo}</strong>
							<span class="meta">{resumenPersonas(t)}{t.grupo ? ' · ' + t.grupo : ''}</span>
							{#if t.limite && t.estado === 'abierta'}<span class="meta" class:vencida={t.vencida}><AlarmClock size={14} />{t.vencida ? 'Venció ' : 'Para '}{formatearLimite(t.limite)}</span>{/if}
							{#if t.atencion}<span class="alerta"><CircleAlert size={14} />{t.atencion}</span>{/if}
							<span class="flecha" aria-hidden="true"><ChevronRight size={17} /></span>
						</button>
					{/each}
				</div>
			{/if}
		{/each}
	{/if}
	{#if cargando && datos}<p class="sr-only" aria-live="polite">Actualizando tareas</p>{/if}
</section>

{#if datos}
	<TareaEditor bind:open={editor} {pedidoId} {contexto} equipos={datos.equipos} responsables={datos.responsables} tarea={editando} onGuardada={alCambiar} />
	{#if elegida}
		<TareaDetalle bind:open={detalle} {pedidoId} tarea={elegida} gestionar={datos.gestionar} equipos={datos.equipos}
			onCambio={alCambiar} onEditar={() => { editando = elegida; detalle = false; editor = true; }} />
	{/if}
{/if}

<style>
	.tareas{display:grid;gap:10px;margin-top:26px;padding-top:22px;border-top:1px solid #dfe5ee}
	.encabezado{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
	h3{display:flex;align-items:center;gap:8px;font-size:17px;font-weight:650;letter-spacing:-.02em}
	.resumen{display:flex;align-items:center;gap:6px;font-size:13px;color:#4c5d76;flex-wrap:wrap}
	.resumen span{color:#62718a}
	.grupo{display:grid;gap:8px;margin-top:6px}
	h4{font-size:13px;font-weight:650;color:#62718a;text-transform:uppercase;letter-spacing:.04em}
	h4 span{display:inline-grid;place-items:center;min-width:20px;height:20px;border-radius:999px;background:#eef3fc;color:#3e5683;font-size:11px;margin-left:4px;padding:0 6px}
	.tarea{position:relative;display:grid;gap:5px;width:100%;text-align:left;padding:14px 40px 14px 14px;border:1px solid #dfe5ee;border-radius:14px;background:white;cursor:pointer;min-height:64px}
	.tarea:hover{border-color:#9fb0cb;background:#fbfcfe}
	.tarea.atencion{border-color:#f0cf9d;background:#fffbf3}
	.tarea strong{font-size:15px;font-weight:650;overflow-wrap:anywhere}
	.linea,.meta,.alerta{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
	.meta{font-size:13px;color:#62718a}
	.meta.vencida{color:#ae352e;font-weight:600}
	.alerta{font-size:13px;color:#8a4b00;font-weight:600}
	.prio{font-size:11px;font-weight:700;padding:2px 7px;border-radius:6px;background:#fff2dc;color:#8a4b00}
	.prio.urgente{background:#fcebe8;color:#ae352e}
	.flecha{position:absolute;right:12px;top:50%;transform:translateY(-50%);color:#8998b0}
	.vacio{background:#f3f6fb;border-radius:12px;padding:16px;color:#4c5d76;display:grid;gap:4px}
	.aviso-error{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;background:#fcebe8;color:#ae352e;border-radius:12px;padding:10px 12px}
	.aviso-error button{display:flex;align-items:center;gap:6px;min-height:44px;padding:0 10px;font-weight:600;cursor:pointer}
</style>
