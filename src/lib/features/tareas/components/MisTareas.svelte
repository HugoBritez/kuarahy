<script lang="ts">
	import { onMount } from 'svelte';
	import { Button, Skeleton, Textarea, toast } from '#lib/ui/index.js';
	import { AlarmClock, CircleCheck, MapPin, RefreshCw, UserRound, WifiOff } from '@lucide/svelte';
	import { enviar, SIN_CONEXION } from '../cliente';
	import { MOTIVOS_RECHAZO, formatearLimite, vencida } from '../tareas';
	import type { MiTarea } from '../tareas-voluntario.server';

	let { tareas = $bindable(null), onVencida }: { tareas: MiTarea[] | null; onVencida: () => void } = $props();

	let error = $state('');
	let cargando = $state(false);
	/** Tarea con el formulario abierto («terminé» o «no puedo»). */
	let abierta = $state<{ id: string; tipo: 'terminar' | 'rechazar' } | null>(null);
	let resultado = $state('');
	let motivo = $state<string>(MOTIVOS_RECHAZO[0]);
	let otroMotivo = $state('');
	let enviando = $state<string | null>(null);
	let errorAccion = $state<{ id: string; texto: string; red: boolean } | null>(null);

	export async function cargar() {
		cargando = true;
		error = '';
		try {
			const res = await fetch('/api/voluntariado/tareas', { cache: 'no-store' });
			if (res.status === 401) return onVencida();
			if (!res.ok) throw new Error();
			tareas = (await res.json()).tareas;
		} catch {
			error = 'No pudimos cargar tus tareas. Revisá tu conexión.';
		} finally {
			cargando = false;
		}
	}

	// Siempre se pide la lista al entrar; mientras, se ve la que ya había.
	onMount(() => {
		cargar();
	});

	async function responder(t: MiTarea, accion: 'aceptar' | 'rechazar' | 'iniciar' | 'terminar') {
		if (enviando) return;
		if (accion === 'terminar' && resultado.trim().length < 3) {
			errorAccion = { id: t.id, texto: 'Contá en pocas palabras qué hiciste.', red: false };
			return;
		}
		enviando = t.id;
		errorAccion = null;
		const r = await enviar('/api/voluntariado/tareas', {
			accion, id: t.id,
			resultado: accion === 'terminar' ? resultado : undefined,
			motivo: accion === 'rechazar' ? (motivo === MOTIVOS_RECHAZO[3] && otroMotivo.trim() ? otroMotivo : motivo) : undefined
		});
		enviando = null;
		if (!r.ok) {
			if (r.status === 401) return onVencida();
			errorAccion = { id: t.id, texto: r.red ? SIN_CONEXION : r.error, red: !!r.red };
			if (r.status === 409 || r.status === 404) await cargar();
			return;
		}
		toast.success(
			accion === 'aceptar' ? '¡Gracias! Quedó aceptada.'
			: accion === 'iniciar' ? 'Avisamos a coordinación que empezaste.'
			: accion === 'terminar' ? '¡Gracias! Coordinación va a revisar lo que hiciste.'
			: 'Avisamos a coordinación que no podés.'
		);
		abierta = null;
		resultado = '';
		otroMotivo = '';
		motivo = MOTIVOS_RECHAZO[0];
		await cargar();
	}

	function abrir(id: string, tipo: 'terminar' | 'rechazar') {
		abierta = { id, tipo };
		errorAccion = null;
	}

	const porResponder = $derived(tareas?.filter((t) => t.estado === 'asignada').length ?? 0);
	const ESTADO: Record<MiTarea['estado'], string> = {
		asignada: 'Esperando tu respuesta',
		aceptada: 'Aceptaste',
		en_curso: 'Estás en esta tarea',
		terminada: 'Terminada, falta que coordinación revise',
		rechazada: 'No podés',
		retirada: 'Retirada'
	};
</script>

{#if error}
	<div class="aviso" role="alert"><p>{error}</p><Button variant="secondary" onclick={cargar}><RefreshCw />Reintentar</Button></div>
{:else if tareas === null}
	<div class="grid gap-2" aria-label="Cargando tus tareas"><Skeleton class="h-28 rounded-2xl" /><Skeleton class="h-28 rounded-2xl" /></div>
{:else if !tareas.length}
	<div class="vacio">
		<CircleCheck size={28} />
		<p><strong>No tenés tareas por ahora.</strong></p>
		<p>Cuando coordinación te asigne una, la vas a ver acá.</p>
	</div>
{:else}
	{#if porResponder}<p class="intro" role="status">{porResponder === 1 ? 'Tenés 1 tarea para responder.' : `Tenés ${porResponder} tareas para responder.`}</p>{/if}
	<ul class="lista">
		{#each tareas as t (t.id)}
			{@const ocupada = enviando === t.id}
			{@const vence = vencida(t.limite)}
			<li class="tarea" data-e={t.estado}>
				<p class="estado">{ESTADO[t.estado]}</p>
				<h3>{t.titulo}</h3>
				<div class="datos">
					<span><MapPin size={15} />{t.lugar}</span>
					{#if t.limite}<span class:vence><AlarmClock size={15} />{vence ? 'Ya pasó la hora: ' : 'Para '}{formatearLimite(t.limite)}</span>{/if}
					{#if t.prioridad === 'urgente'}<span class="urgente">Urgente</span>{/if}
					{#if t.coordina}<span><UserRound size={15} />Coordina {t.coordina}</span>{/if}
				</div>
				{#if t.instrucciones}<p class="instrucciones">{t.instrucciones}</p>{/if}
				{#if t.estado === 'en_curso' && t.motivo}<p class="pedido-revision">Coordinación te pidió: {t.motivo}</p>{/if}
				{#if t.estado === 'terminada' && t.resultado}<p class="resultado">Contaste: «{t.resultado}»</p>{/if}

				{#if errorAccion?.id === t.id}<p class="error" role="alert">{#if errorAccion.red}<WifiOff size={16} />{/if}{errorAccion.texto}</p>{/if}
				{#if abierta?.id === t.id && abierta.tipo === 'terminar'}
					<label class="campo">
						<span>¿Qué hiciste? Contalo en pocas palabras</span>
						<Textarea bind:value={resultado} rows={3} maxlength={500} placeholder="Ej.: Entregamos 3 kits y limpiamos el patio" />
					</label>
					<div class="botones">
						<Button size="lg" fullWidth pending={ocupada} class="bg-[#4c6393] text-white hover:bg-[#3f5582]" onclick={() => responder(t, 'terminar')}>{errorAccion?.id === t.id && errorAccion.red ? 'Volver a intentar' : 'Enviar'}</Button>
						<Button variant="ghost" fullWidth disabled={ocupada} onclick={() => (abierta = null)}>Volver</Button>
					</div>
				{:else if abierta?.id === t.id && abierta.tipo === 'rechazar'}
					<fieldset class="campo">
						<legend>¿Por qué no podés? (opcional)</legend>
						{#each MOTIVOS_RECHAZO as m (m)}
							<label class="radio"><input type="radio" bind:group={motivo} value={m} />{m}</label>
						{/each}
						{#if motivo === MOTIVOS_RECHAZO[3]}<Textarea bind:value={otroMotivo} rows={2} maxlength={200} placeholder="Contanos brevemente" />{/if}
					</fieldset>
					<div class="botones">
						<Button size="lg" fullWidth pending={ocupada} class="bg-[#ae352e] text-white hover:bg-[#962b25]" onclick={() => responder(t, 'rechazar')}>{errorAccion?.id === t.id && errorAccion.red ? 'Volver a intentar' : 'Avisar que no puedo'}</Button>
						<Button variant="ghost" fullWidth disabled={ocupada} onclick={() => (abierta = null)}>Volver</Button>
					</div>
				{:else if t.estado === 'asignada'}
					<div class="botones dos">
						<Button size="lg" fullWidth pending={ocupada} class="bg-[#4c6393] text-white hover:bg-[#3f5582]" onclick={() => responder(t, 'aceptar')}>Acepto</Button>
						<Button size="lg" fullWidth variant="secondary" disabled={ocupada} onclick={() => abrir(t.id, 'rechazar')}>No puedo</Button>
					</div>
				{:else if t.estado === 'aceptada'}
					<div class="botones">
						<Button size="lg" fullWidth pending={ocupada} class="bg-[#4c6393] text-white hover:bg-[#3f5582]" onclick={() => responder(t, 'iniciar')}>Empezar ahora</Button>
						<Button variant="ghost" fullWidth disabled={ocupada} onclick={() => abrir(t.id, 'rechazar')}>Ya no puedo</Button>
					</div>
				{:else if t.estado === 'en_curso'}
					<Button size="lg" fullWidth class="bg-[#2f7a55] text-white hover:bg-[#276747]" onclick={() => abrir(t.id, 'terminar')}>Terminé</Button>
				{/if}
			</li>
		{/each}
	</ul>
	<p class="nota">La dirección exacta y el contacto de la familia te los pasa coordinación.</p>
{/if}
{#if cargando && tareas}<span class="sr-only" aria-live="polite">Actualizando</span>{/if}

<style>
	.lista{display:grid;gap:12px}
	.tarea{border:1px solid #dfe5ee;border-radius:18px;padding:16px;display:grid;gap:10px;background:white}
	.tarea[data-e='asignada']{border-color:#9fb0cb;box-shadow:0 0 0 3px #eef3fc}
	.estado{font-size:13px;font-weight:650;color:#4c6393}
	.tarea[data-e='en_curso'] .estado{color:#8a4b00}
	.tarea[data-e='terminada'] .estado{color:#1d6b4a}
	h3{font-size:18px;font-weight:650;line-height:1.3;overflow-wrap:anywhere;color:#202e46}
	.datos{display:grid;gap:6px;font-size:14px;color:#4c5d76}
	.datos span{display:flex;align-items:center;gap:7px}
	.datos .vence{color:#ae352e;font-weight:600}
	.urgente{color:#ae352e;font-weight:700}
	.instrucciones{white-space:pre-line;font-size:15px;line-height:1.55;background:#f3f6fb;border-radius:12px;padding:10px 12px;overflow-wrap:anywhere}
	.pedido-revision{font-size:14px;color:#7a4300;background:#fff6e5;border-radius:12px;padding:10px 12px;font-weight:550}
	.resultado{font-size:14px;color:#1d6b4a}
	.botones{display:grid;gap:6px}
	.botones.dos{grid-template-columns:1fr 1fr}
	.campo{display:grid;gap:6px;font-size:15px;font-weight:550;border:0;padding:0;margin:0}
	legend{margin-bottom:4px}
	.radio{display:flex;align-items:center;gap:10px;min-height:46px;padding:0 10px;border-radius:12px;font-weight:450;cursor:pointer}
	.radio:has(input:checked){background:#e7edf8}
	.radio input{width:18px;height:18px;accent-color:#4c6393}
	.error{display:flex;gap:8px;align-items:flex-start;font-size:14px;color:#ae352e;background:#fcebe8;border-radius:10px;padding:10px 12px}
	.vacio{display:grid;justify-items:center;text-align:center;gap:4px;color:#4c5d76;padding:20px 8px}
	.vacio :global(svg){color:#2f7a55;margin-bottom:4px}
	.intro{font-weight:600;color:#3e5683;margin-bottom:10px}
	.nota{font-size:13px;color:#62718a;margin-top:10px}
	.aviso{display:grid;gap:10px;color:#ae352e}
</style>
