<script lang="ts">
	import { tiempoRelativo } from '#lib/shared/coordenadas.js';
	import { Button, Dialog, Select, Textarea, toast } from '#lib/ui/index.js';
	import { AlarmClock, CircleAlert, History, Pencil, UserPlus, UserRound, Users, WifiOff } from '@lucide/svelte';
	import ElegirPersonas from './ElegirPersonas.svelte';
	import EstadoTarea from './EstadoTarea.svelte';
	import { enviar } from '../cliente';
	import { ESTADOS_PARTICIPACION, PRIORIDADES, formatearLimite } from '../tareas';
	import type { DatosTareasPedido, TareaPanel } from '../tareas.server';

	let {
		open = $bindable(false),
		pedidoId,
		tarea,
		gestionar,
		equipos,
		onCambio,
		onEditar
	}: {
		open: boolean;
		pedidoId: string;
		tarea: TareaPanel;
		gestionar: boolean;
		equipos: DatosTareasPedido['equipos'];
		onCambio: () => Promise<void> | void;
		onEditar: () => void;
	} = $props();

	type Panel =
		| { tipo: 'sumar' }
		| { tipo: 'retirar' | 'devolver' | 'reemplazar'; asignacionId: string; nombre: string }
		| { tipo: 'cerrar' | 'reabrir' | 'cancelar' };

	let panel = $state<Panel | null>(null);
	let motivo = $state('');
	let elegidas = $state<string[]>([]);
	let guardando = $state(false);
	let error = $state('');
	let sinRed = $state(false);

	$effect(() => {
		if (!open) cerrarPanel();
	});

	const abierta = $derived(tarea.estado === 'abierta');
	const equipo = $derived(equipos.find((e) => e.id === tarea.grupoId));
	const asignadas = $derived(tarea.personas.map((p) => p.voluntarioId));
	const sinTerminar = $derived(tarea.personas.filter((p) => p.estado !== 'terminada').length);
	const cierreEsExcepcion = $derived(!tarea.personas.length || sinTerminar > 0);

	function abrirPanel(p: Panel) {
		panel = p;
		motivo = '';
		elegidas = [];
		error = '';
		sinRed = false;
	}
	function cerrarPanel() {
		panel = null;
		error = '';
	}

	const TEXTOS: Record<Panel['tipo'], { titulo: string; boton: string; pide: string; motivoObligatorio: boolean }> = {
		sumar: { titulo: 'Sumar personas', boton: 'Asignar y avisar', pide: '', motivoObligatorio: false },
		retirar: { titulo: 'Retirar de la tarea', boton: 'Retirar', pide: '¿Por qué la retirás?', motivoObligatorio: true },
		reemplazar: { titulo: 'Reemplazar persona', boton: 'Reemplazar', pide: '¿Por qué la reemplazás?', motivoObligatorio: true },
		devolver: { titulo: 'Pedir que revise', boton: 'Devolver la tarea', pide: '¿Qué falta o qué hay que corregir?', motivoObligatorio: true },
		cerrar: { titulo: 'Verificar y cerrar', boton: 'Cerrar tarea', pide: 'Contá por qué la cerrás aunque no todos terminaron', motivoObligatorio: false },
		reabrir: { titulo: 'Reabrir tarea', boton: 'Reabrir', pide: '¿Por qué la reabrís?', motivoObligatorio: true },
		cancelar: { titulo: 'Cancelar tarea', boton: 'Cancelar tarea', pide: '¿Por qué ya no hace falta?', motivoObligatorio: true }
	};

	async function confirmar() {
		if (!panel || guardando) return;
		const t = TEXTOS[panel.tipo];
		const pideMotivo = t.motivoObligatorio || (panel.tipo === 'cerrar' && cierreEsExcepcion);
		if (pideMotivo && motivo.trim().length < 3) {
			error = 'Escribí el motivo en pocas palabras.';
			return;
		}
		if ((panel.tipo === 'sumar' || panel.tipo === 'reemplazar') && !elegidas.length) {
			error = 'Elegí a quién asignar.';
			return;
		}
		guardando = true;
		error = '';
		const base = { tareaId: tarea.id, version: tarea.version, motivo };
		const datos =
			panel.tipo === 'sumar' ? { operacion: 'asignar', tareaId: tarea.id, personas: elegidas }
			: panel.tipo === 'reemplazar' ? { operacion: 'reemplazar', asignacionId: panel.asignacionId, voluntarioId: elegidas[0], motivo }
			: panel.tipo === 'retirar' || panel.tipo === 'devolver' ? { operacion: panel.tipo, asignacionId: panel.asignacionId, motivo }
			: { operacion: panel.tipo, ...base };
		const r = await enviar(`/panel/pedidos/${encodeURIComponent(pedidoId)}/tareas`, datos);
		guardando = false;
		if (!r.ok) {
			error = r.error;
			sinRed = !!r.red;
			if (r.status === 409) await onCambio();
			return;
		}
		const tipo = panel.tipo;
		toast.success(
			tipo === 'sumar' ? (r.agregadas ? `Listo, ${r.agregadas === 1 ? 'se sumó 1 persona' : 'se sumaron ' + r.agregadas + ' personas'}.` : 'Esas personas ya estaban en la tarea.')
			: tipo === 'cerrar' ? 'Tarea verificada y cerrada.'
			: tipo === 'reabrir' ? 'Tarea reabierta.'
			: tipo === 'cancelar' ? 'Tarea cancelada.'
			: tipo === 'devolver' ? 'Le pedimos que revise.'
			: 'Asignación actualizada.'
		);
		cerrarPanel();
		await onCambio();
		if (tipo === 'cerrar' || tipo === 'cancelar') open = false;
	}
</script>

<Dialog bind:open title={tarea.titulo} size="lg">
	<div class="detalle">
		<div class="chips">
			<EstadoTarea fase={tarea.fase} />
			{#if tarea.prioridad !== 'normal'}<span class="chip" data-p={tarea.prioridad}>Prioridad {PRIORIDADES[tarea.prioridad].toLowerCase()}</span>{/if}
			{#if tarea.limite}
				<span class="chip" class:vencida={tarea.vencida}><AlarmClock size={14} />{tarea.vencida ? 'Venció ' : 'Para '}{formatearLimite(tarea.limite)}</span>
			{/if}
		</div>

		{#if tarea.atencion}
			<p class="atencion" role="status"><CircleAlert size={18} />{tarea.atencion}</p>
		{/if}

		{#if tarea.instrucciones}<p class="instrucciones">{tarea.instrucciones}</p>{/if}
		<dl>
			<div><dt><UserRound size={15} />Responsable</dt><dd>{tarea.responsable ?? 'Sin responsable'}</dd></div>
			<div><dt><Users size={15} />Equipo</dt><dd>{tarea.grupo ?? 'Sin equipo'}</dd></div>
		</dl>

		<section>
			<h4>Personas ({tarea.personas.length})</h4>
			{#each tarea.personas as p (p.id)}
				<div class="persona">
					<div class="fila">
						<strong>{p.nombre}</strong>
						<span class="estado" data-e={p.estado}>{ESTADOS_PARTICIPACION[p.estado]}</span>
					</div>
					{#if p.alerta}<p class="alerta"><CircleAlert size={14} />{p.alerta}</p>{/if}
					{#if p.resultado && p.estado === 'terminada'}<p class="resultado">«{p.resultado}»</p>{/if}
					{#if p.motivo && p.estado === 'en_curso'}<p class="motivo">Le pediste: {p.motivo}</p>{/if}
					{#if gestionar && abierta && !panel}
						<div class="acciones">
							{#if p.estado === 'terminada'}<button type="button" onclick={() => abrirPanel({ tipo: 'devolver', asignacionId: p.id, nombre: p.nombre })}>Pedir que revise</button>{/if}
							{#if equipo}<button type="button" onclick={() => abrirPanel({ tipo: 'reemplazar', asignacionId: p.id, nombre: p.nombre })}>Reemplazar</button>{/if}
							<button type="button" onclick={() => abrirPanel({ tipo: 'retirar', asignacionId: p.id, nombre: p.nombre })}>Retirar</button>
						</div>
					{/if}
				</div>
			{:else}
				<p class="vacio">Nadie asignado todavía.</p>
			{/each}
			{#if gestionar && abierta && !panel}
				{#if equipo}
					<Button variant="secondary" fullWidth size="lg" onclick={() => abrirPanel({ tipo: 'sumar' })}><UserPlus />Sumar personas</Button>
				{:else}
					<p class="vacio">Para asignar personas, elegí un equipo en <button type="button" class="enlace" onclick={onEditar}>Editar</button>.</p>
				{/if}
			{/if}
		</section>

		{#if panel}
			{@const t = TEXTOS[panel.tipo]}
			<section class="panel" aria-label={t.titulo}>
				<h4>{t.titulo}{'nombre' in panel ? ': ' + panel.nombre : ''}</h4>
				{#if (panel.tipo === 'sumar' || panel.tipo === 'reemplazar') && equipo}
					<ElegirPersonas miembros={equipo.miembros} bind:elegidas yaAsignadas={asignadas} unaSola={panel.tipo === 'reemplazar'} />
				{/if}
				{#if panel.tipo === 'cerrar'}
					<p class="texto">{cierreEsExcepcion ? (tarea.personas.length ? `${sinTerminar === 1 ? 'Una persona todavía no terminó' : sinTerminar + ' personas todavía no terminaron'}. Se va a registrar como excepción.` : 'Nadie trabajó en esta tarea. Se va a registrar como excepción.') : 'Revisaste lo que contó cada persona. El pedido no se cierra solo.'}</p>
				{/if}
				{#if t.pide && (t.motivoObligatorio || cierreEsExcepcion)}
					<label class="campo"><span>{t.pide}</span><Textarea bind:value={motivo} rows={2} maxlength={300} /></label>
				{/if}
				{#if error}<p class="error" role="alert">{#if sinRed}<WifiOff size={16} />{/if}{error}</p>{/if}
				<div class="pie">
					<Button type="button" variant="ghost" onclick={cerrarPanel} disabled={guardando}>Volver</Button>
					<Button type="button" size="lg" pending={guardando} onclick={confirmar}
						class={'flex-1 text-white ' + (panel.tipo === 'cancelar' || panel.tipo === 'retirar' ? 'bg-[#ae352e] hover:bg-[#962b25]' : 'bg-[#4c6393] hover:bg-[#3f5582]')}>
						{sinRed ? 'Volver a intentar' : t.boton}
					</Button>
				</div>
			</section>
		{/if}

		{#if tarea.anteriores.length}
			<details>
				<summary>Ya no participan ({tarea.anteriores.length})</summary>
				{#each tarea.anteriores as a, i (i)}
					<p class="anterior"><strong>{a.nombre}</strong> · {ESTADOS_PARTICIPACION[a.estado]}{a.motivo ? ': ' + a.motivo : ''}</p>
				{/each}
			</details>
		{/if}
		<details>
			<summary><History size={16} />Historial</summary>
			{#each tarea.historial as h, i (i)}
				<p class="cambio">{h.texto}<small>{tiempoRelativo(h.creado)}</small></p>
			{:else}<p class="vacio">Sin cambios registrados.</p>{/each}
		</details>
	</div>
	{#snippet footer()}
		{#if gestionar && !panel}
			<div class="pie">
				{#if abierta}
					<Button type="button" variant="ghost" onclick={() => abrirPanel({ tipo: 'cancelar' })}>Cancelar tarea</Button>
					<Button type="button" variant="secondary" onclick={onEditar}><Pencil />Editar</Button>
					<Button type="button" size="lg" class="flex-1 bg-[#4c6393] text-white hover:bg-[#3f5582]" onclick={() => abrirPanel({ tipo: 'cerrar' })}>
						{tarea.fase === 'para_verificar' ? 'Verificar y cerrar' : 'Cerrar tarea'}
					</Button>
				{:else}
					<Button type="button" size="lg" fullWidth class="bg-[#4c6393] text-white hover:bg-[#3f5582]" onclick={() => abrirPanel({ tipo: 'reabrir' })}>Reabrir tarea</Button>
				{/if}
			</div>
		{/if}
	{/snippet}
</Dialog>

<style>
	.detalle{display:grid;gap:16px;font-size:14px;color:#202e46;overflow-wrap:anywhere}
	.chips,.fila,.acciones,dt,.atencion,.alerta,.error,summary{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
	.chip{display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:600;padding:4px 9px;border-radius:8px;background:#eef3fc;color:#3e5683}
	.chip[data-p='urgente'],.chip.vencida{background:#fcebe8;color:#ae352e}
	.chip[data-p='alta']{background:#fff2dc;color:#8a4b00}
	.atencion{background:#fff6e5;color:#7a4300;padding:12px;border-radius:12px;font-weight:600}
	.instrucciones{white-space:pre-line;line-height:1.55;font-size:15px}
	dl{display:grid;grid-template-columns:1fr 1fr;gap:10px;background:#f3f6fb;padding:12px;border-radius:12px}
	dt{font-size:12px;color:#62718a}
	dd{font-weight:600;margin-top:2px}
	h4{font-size:15px;font-weight:650;margin-bottom:8px}
	section{display:grid;gap:8px}
	.persona{border:1px solid #dfe5ee;border-radius:12px;padding:12px;display:grid;gap:6px}
	.fila{justify-content:space-between}
	.estado{font-size:12px;font-weight:650;padding:3px 9px;border-radius:999px;background:#edf0f5;color:#4c5d76}
	.estado[data-e='aceptada']{background:#e6eefc;color:#2f4f8a}
	.estado[data-e='en_curso']{background:#fff2dc;color:#8a4b00}
	.estado[data-e='terminada']{background:#e3f4ea;color:#1d6b4a}
	.alerta{color:#ae352e;font-size:13px;font-weight:600}
	.resultado{font-size:14px;color:#2b3a55;background:#f6faf7;border-left:3px solid #6fb08e;padding:6px 10px;border-radius:0 8px 8px 0}
	.motivo{font-size:13px;color:#7a4300}
	.acciones button{min-height:44px;padding:0 12px;border-radius:10px;border:1px solid #d6deea;color:#3e5683;font-weight:600;font-size:13px;cursor:pointer;background:white}
	.acciones button:hover{background:#eef3fc}
	.panel{background:#f3f6fb;border-radius:14px;padding:14px}
	.campo{display:grid;gap:6px;font-weight:550}
	.texto{color:#4c5d76}
	.error{color:#ae352e;background:#fcebe8;border-radius:10px;padding:10px 12px}
	.pie{display:flex;gap:8px;align-items:center;width:100%;flex-wrap:wrap}
	.vacio{color:#62718a}
	.enlace{color:#4c6393;font-weight:600;text-decoration:underline;min-height:44px;cursor:pointer}
	details{border-top:1px solid #dfe5ee;padding-top:4px}
	summary{min-height:44px;font-weight:600;cursor:pointer;list-style:none}
	summary::-webkit-details-marker{display:none}
	.anterior{color:#4c5d76;padding:4px 0}
	.cambio{border-left:2px solid #ced9ec;padding:0 10px;margin:0 0 10px;display:grid;gap:2px}
	.cambio small{font-size:12px;color:#62718a}
	@media(max-width:420px){dl{grid-template-columns:1fr}}
</style>
