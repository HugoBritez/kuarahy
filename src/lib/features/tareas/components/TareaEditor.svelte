<script lang="ts">
	import { Button, Dialog, Input, Select, Textarea, toast } from '#lib/ui/index.js';
	import { tick } from 'svelte';
	import { CalendarDays, ChevronRight, ClipboardList, Users, WifiOff } from '@lucide/svelte';
	import ElegirPersonas from './ElegirPersonas.svelte';
	import { enviar } from '../cliente';
	import { PRIORIDADES, formatearLimite, paraguayAUtc, utcAParaguay, type Prioridad } from '../tareas';
	import type { DatosTareasPedido, TareaPanel } from '../tareas.server';

	let {
		open = $bindable(false),
		pedidoId,
		contexto,
		equipos,
		responsables,
		tarea = null,
		onGuardada
	}: {
		open: boolean;
		pedidoId: string;
		/** Ciudad y área heredadas del pedido. */
		contexto: string;
		equipos: DatosTareasPedido['equipos'];
		responsables: DatosTareasPedido['responsables'];
		/** Con una tarea, edita; sin tarea, crea. */
		tarea?: TareaPanel | null;
		onGuardada: () => void;
	} = $props();

	const formulario = $props.id();
	const secciones = {
		asignar: { nombre: 'Asignación', icono: Users },
		fecha: { nombre: 'Fecha límite', icono: CalendarDays },
		notas: { nombre: 'Instrucciones', icono: ClipboardList }
	} as const;
	type Seccion = keyof typeof secciones;
	const opciones = Object.keys(secciones) as Seccion[];
	let seccion = $state<Seccion | null>(null);
	let fechaTemporal = $state('');
	let textoTemporal = $state('');
	let equipoTemporal = $state('');
	let coordinadorTemporal = $state('');
	let seleccion = $state<string[]>([]);
	let volverA: HTMLButtonElement | undefined;
	let cuerpo: HTMLDivElement;
	let ahora = $state(Date.now());

	const NINGUNO = '__ninguno';
	const claveBorrador = $derived('kuarahy_tarea_' + pedidoId);

	let id = $state('');
	let titulo = $state('');
	let instrucciones = $state('');
	let prioridad = $state<Prioridad>('normal');
	let limite = $state('');
	let responsableId = $state(NINGUNO);
	let grupoId = $state(NINGUNO);
	let personas = $state<string[]>([]);
	let guardando = $state(false);
	let error = $state('');
	let sinRed = $state(false);
	let abiertoAntes = false;

	// Al abrir: carga la tarea o recupera el borrador que quedó sin enviar.
	$effect(() => {
		if (open && !abiertoAntes) {
			seccion = null;
			error = '';
			sinRed = false;
			if (tarea) {
				id = tarea.id;
				titulo = tarea.titulo;
				instrucciones = tarea.instrucciones ?? '';
				prioridad = tarea.prioridad;
				limite = utcAParaguay(tarea.limite);
				responsableId = tarea.responsableId ?? NINGUNO;
				grupoId = tarea.grupoId ?? NINGUNO;
				personas = [];
			} else {
				const guardado = leerBorrador();
				id = guardado?.id ?? crypto.randomUUID();
				titulo = guardado?.titulo ?? '';
				instrucciones = guardado?.instrucciones ?? '';
				prioridad = guardado?.prioridad ?? 'normal';
				limite = guardado?.limite ?? '';
				responsableId = guardado?.responsableId ?? NINGUNO;
				grupoId = guardado?.grupoId ?? NINGUNO;
				personas = guardado?.personas ?? [];
			}
		}
		abiertoAntes = open;
	});

	// El borrador vive en esta pestaña hasta que se guarda.
	$effect(() => {
		if (!open || tarea) return;
		const datos = { id, titulo, instrucciones, prioridad, limite, responsableId, grupoId, personas };
		try { sessionStorage.setItem(claveBorrador, JSON.stringify(datos)); } catch { /* sin almacenamiento */ }
	});

	function leerBorrador() {
		try {
			const crudo = sessionStorage.getItem(claveBorrador);
			return crudo ? JSON.parse(crudo) : null;
		} catch {
			return null;
		}
	}

	const equipo = $derived(equipos.find((e) => e.id === grupoId));
	const equipoActual = $derived(equipos.find(e => e.id === equipoTemporal));
	const responsable = $derived(responsables.find(r => r.id === responsableId));
	const fechaUtc = $derived(limite && paraguayAUtc(limite));
	const resumen = $derived({
		asignar: personas.length ? (personas.length === 1 ? '1 persona' : personas.length + ' personas')
			: [equipo?.nombre, responsable?.nombre].filter(Boolean).join(' · ') || 'Sin asignar',
		fecha: fechaUtc ? formatearLimite(fechaUtc) : 'Sin fecha',
		notas: instrucciones.trim() || 'Agregar'
	});

	function editar(opcion: Seccion, boton: HTMLButtonElement) {
		volverA = boton;
		fechaTemporal = limite;
		textoTemporal = instrucciones;
		equipoTemporal = grupoId;
		coordinadorTemporal = responsableId;
		seleccion = [...personas];
		ahora = Date.now();
		seccion = opcion;
		void tick().then(() => cuerpo?.focus());
	}

	function volver(aplicar: boolean) {
		if (aplicar) {
			if (seccion === 'fecha') {
				if (fechaInvalida) return;
				limite = fechaTemporal;
			} else if (seccion === 'notas') instrucciones = textoTemporal.trim();
			else if (seccion === 'asignar') {
				grupoId = equipoTemporal;
				responsableId = coordinadorTemporal;
				personas = [...seleccion];
			}
			error = '';
		}
		seccion = null;
		void tick().then(() => volverA?.focus());
	}

	function elegirEquipo(valor: string) {
		if (valor === equipoTemporal) return;
		equipoTemporal = valor;
		seleccion = [];
	}

	function atajo(dias: number, hora: number) {
		const dia = utcAParaguay(new Date(ahora + dias * 86400000).toISOString()).slice(0, 10);
		return dia + 'T' + hora + ':00';
	}
	const fechaElegida = $derived(paraguayAUtc(fechaTemporal));
	const fechaInvalida = $derived(!!fechaTemporal && (!fechaElegida ||
		(fechaElegida !== tarea?.limite && Date.parse(fechaElegida) < ahora - 60000)));

	async function guardar(e: SubmitEvent) {
		e.preventDefault();
		if (guardando || seccion) return;
		error = '';
		sinRed = false;
		if (titulo.trim().length < 3) {
			error = 'Escribí al menos 3 caracteres para la tarea.';
			return;
		}
		guardando = true;
		const r = await enviar(`/panel/pedidos/${encodeURIComponent(pedidoId)}/tareas`, {
			operacion: tarea ? 'editar' : 'crear',
			id: tarea ? undefined : id,
			tareaId: tarea?.id,
			version: tarea?.version,
			titulo,
			instrucciones,
			prioridad,
			limite,
			responsableId: responsableId === NINGUNO ? '' : responsableId,
			grupoId: grupoId === NINGUNO ? '' : grupoId,
			personas: tarea ? [] : personas
		});
		guardando = false;
		if (!r.ok) {
			error = r.error;
			sinRed = !!r.red;
			if (r.status === 409) onGuardada();
			return;
		}
		if (!tarea) try { sessionStorage.removeItem(claveBorrador); } catch { /* sin almacenamiento */ }
		toast.success(tarea ? 'Tarea actualizada.' : personas.length ? `Tarea creada y asignada a ${personas.length === 1 ? '1 persona' : personas.length + ' personas'}.` : 'Tarea guardada. Podés asignar personas después.');
		open = false;
		onGuardada();
	}

	function descartar() {
		if (!tarea) try { sessionStorage.removeItem(claveBorrador); } catch { /* sin almacenamiento */ }
		open = false;
	}
</script>

<Dialog bind:open size="md" title={seccion ? secciones[seccion].nombre : tarea ? 'Editar tarea' : 'Crear tarea'}
	description={seccion ? undefined : contexto}>
	<div bind:this={cuerpo} tabindex="-1" class="grid min-w-0 gap-4 outline-none">
		{#if !seccion}
			<form id={formulario} onsubmit={guardar} novalidate class="grid min-w-0 gap-4">
				<label class="grid gap-2">
					<span class="text-sm font-semibold">¿Qué hay que hacer?</span>
					<Input bind:value={titulo} maxlength={90} required placeholder="Ej. Llevar 5 kits de limpieza" autocomplete="off"/>
				</label>
				<fieldset class="min-w-0">
					<legend class="mb-2 text-sm font-semibold">Prioridad</legend>
					<div class="grid grid-cols-3 gap-1 rounded-2xl bg-field p-1">
						{#each Object.entries(PRIORIDADES) as [valor, etiqueta] (valor)}
							<label class="flex min-h-11 cursor-pointer items-center justify-center rounded-xl text-sm font-semibold focus-within:ring-2 focus-within:ring-[#4c6393] {prioridad === valor ? 'bg-white text-[#405580] shadow-sm' : 'text-muted'}">
								<input type="radio" class="sr-only" name="prioridad" value={valor} bind:group={prioridad}/>{etiqueta}
							</label>
						{/each}
					</div>
				</fieldset>
				<div class="min-w-0 divide-y divide-border">
					{#each opciones as clave (clave)}
						{@const Icono = secciones[clave].icono}
						<button type="button" class="fila" disabled={guardando} onclick={e => editar(clave, e.currentTarget)}>
							<Icono class="size-5 text-[#4c6393]"/>
							<span class="font-medium">{secciones[clave].nombre}</span>
							<span class="truncate text-right text-[#405580]">{resumen[clave]}</span>
							<ChevronRight class="size-4 text-muted"/>
						</button>
					{/each}
				</div>
				{#if tarea?.grupoId && grupoId !== tarea.grupoId && tarea.personas.length}
					<p class="text-sm text-navy">El cambio de equipo conserva las asignaciones. Revisalas al guardar.</p>
				{/if}
			</form>
		{:else if seccion === 'asignar'}
			<div class="grid min-w-0 gap-2">
				<span class="text-sm font-semibold">Equipo</span>
				<Select ariaLabel="Equipo" value={equipoTemporal} onValueChange={elegirEquipo}
					items={[{ value: NINGUNO, label: equipos.length ? 'Sin equipo' : 'No hay equipos en esta ciudad' },
						...equipos.map(e => ({ value: e.id, label: e.nombre + (e.pausado ? ' (pausado)' : ''), description: e.miembros.length === 1 ? '1 integrante' : e.miembros.length + ' integrantes' }))]}/>
			</div>
			{#if !tarea && equipoActual}
				<ElegirPersonas miembros={equipoActual.miembros} bind:elegidas={seleccion}/>
			{/if}
			<div class="grid min-w-0 gap-2">
				<span class="text-sm font-semibold">Responsable de coordinación</span>
				<Select ariaLabel="Responsable de coordinación" bind:value={coordinadorTemporal}
					items={[{ value: NINGUNO, label: 'Sin responsable' }, ...responsables.map(r => ({ value: r.id, label: r.nombre }))]}/>
			</div>
		{:else if seccion === 'fecha'}
			<div class="flex flex-wrap gap-2">
				{#each [{nombre:'Hoy 18:00', fecha:atajo(0,18)}, {nombre:'Mañana 12:00', fecha:atajo(1,12)}] as opcion (opcion.fecha)}
					{#if Date.parse(paraguayAUtc(opcion.fecha) ?? '') > ahora}
						<button type="button" class="atajo" aria-pressed={fechaTemporal === opcion.fecha}
							onclick={() => fechaTemporal = opcion.fecha}>{opcion.nombre}</button>
					{/if}
				{/each}
				<button type="button" class="atajo" aria-pressed={!fechaTemporal} onclick={() => fechaTemporal = ''}>Sin fecha</button>
			</div>
			<label class="grid gap-2 text-sm font-medium">
				Fecha y hora de Paraguay
				<input class="min-h-12 w-full min-w-0 rounded-xl border border-border bg-field px-3 text-base" type="datetime-local" bind:value={fechaTemporal}/>
			</label>
			{#if fechaInvalida}<p role="alert" class="text-sm text-danger">Elegí una fecha y hora futuras.</p>{/if}
		{:else}
			<label class="grid gap-2 text-sm font-medium">
				¿Qué necesitan saber los voluntarios?
				<Textarea bind:value={textoTemporal} maxlength={1000} rows={4} placeholder="Ej. Llevar guantes y bolsas."/>
			</label>
			<p class="text-sm text-muted">Evitá incluir teléfonos o direcciones de la familia.</p>
		{/if}
	</div>

	{#snippet footer()}
		<div class="grid w-full gap-2 lg:w-full!">
			{#if error && !seccion}
				<p class="flex items-start gap-2 text-sm text-danger" role="alert">{#if sinRed}<WifiOff size={16}/>{/if}{error}</p>
			{/if}
			<div class="flex items-center gap-2">
				{#if seccion}
					<Button type="button" variant="ghost" class="min-h-11" onclick={() => volver(false)}>Cancelar</Button>
					<Button type="button" size="lg" disabled={seccion === 'fecha' && fechaInvalida}
						class="flex-1 bg-[#4c6393] text-white hover:bg-[#3f5582]" onclick={() => volver(true)}>Listo</Button>
				{:else}
					<Button type="button" variant="ghost" class="min-h-11" onclick={descartar} disabled={guardando}>{tarea ? 'Cancelar' : 'Descartar'}</Button>
					<Button type="submit" form={formulario} size="lg" pending={guardando} class="flex-1 bg-[#4c6393] text-white hover:bg-[#3f5582]">
						{sinRed ? 'Reintentar' : tarea ? 'Guardar cambios' : 'Crear tarea'}
					</Button>
				{/if}
			</div>
		</div>
	{/snippet}
</Dialog>

<style>
	.fila {
		display: grid;
		grid-template-columns: auto auto minmax(0, 1fr) auto;
		align-items: center;
		gap: 10px;
		width: 100%;
		min-height: 52px;
		font-size: 14px;
		text-align: left;
		cursor: pointer;
	}
	.fila:hover { background: var(--surface-secondary); }
	.atajo {
		cursor: pointer;
		min-height: 44px;
		border-radius: 12px;
		padding: 0 12px;
		background: var(--color-field, #f2f3f5);
		color: #405580;
		font-size: 14px;
		font-weight: 550;
	}
	.atajo[aria-pressed="true"] { background: #4c6393; color: white; }
</style>
