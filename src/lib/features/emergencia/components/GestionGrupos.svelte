<script lang="ts">
	import { enhance } from '$app/forms';
	import { Users, Plus, Pencil, ExternalLink } from '@lucide/svelte';
	import { Button, Dialog, Select, Input, Field, toast } from '#lib/ui/index.js';
	import { CATEGORIAS, esCategoria } from '#lib/features/permisos/permisos.js';
	import SelectorZona from '#lib/shared/SelectorZona.svelte';
	import type { DatosLugaresPanel } from '../panel-lugares.server';
	type Grupo = DatosLugaresPanel['grupos'][number];

	let { data }: { data: DatosLugaresPanel } = $props();
	let actual = $state<Grupo>();
	let responsable = $state('ninguno');
	let verLista = $state(false);
	let equipoId = $state('');
	let procesando = $state('');
	const seleccionado = $derived(data.grupos.find(g => g.id === equipoId));
	const referentes = $derived([{ value: 'ninguno', label: 'Sin asignar' },
		...new Map(data.responsables.filter(r => (!r.zonaK || r.zonaK === zona) && (!r.categoria || r.categoria === area))
			.map(r => [r.id, { value: r.id, label: r.nombre }])).values()]);
	let open = $state(false);
	let zona = $state('');
	let area = $state('');
	let error = $state('');
	let guardando = $state(false);
	const opciones = $derived(data.zonasGrupos.map(z => ({ id: z.k, nombre: z.nombre, grupo: z.grupo })));
	const areas = $derived(Object.entries(CATEGORIAS).filter(([k]) =>
		data.zonasGrupos.find(z => z.k === zona)?.areas.includes(k)).map(([value,label]) => ({ value,label })));
	function abrir(g?: Grupo) {
		actual = g;
		responsable = g?.responsable && g.responsableId ? g.responsableId : 'ninguno';
		zona = g?.zonaK || (opciones.length === 1 ? opciones[0].id : '');
		area = g?.categoria || '';
		error = '';
		open = true;
	}
</script>

<section class="grid gap-3 rounded-2xl border border-border bg-surface p-4">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<h2 class="flex items-center gap-2 font-bold text-navy"><Users class="size-5"/>Equipos de voluntarios</h2>
		<Button class="bg-[#4c6393] text-white hover:bg-[#3f5582]" onclick={() => abrir()}><Plus class="size-4"/>Crear equipo</Button>
	</div>
	{#each data.grupos as grupo (grupo.id)}
		<div class="grid gap-3 border-t border-border pt-4">
			<div class="min-w-0 break-words">
				<strong class="text-lg text-navy">{grupo.nombre}</strong>
				<p class="text-sm text-muted">{opciones.find(o => o.id === grupo.zonaK)?.nombre ?? 'Falta ciudad'} · {esCategoria(grupo.categoria) ? CATEGORIAS[grupo.categoria] : 'Falta área'}</p>
				<p class="text-sm font-medium text-[#405580]">{grupo.oculto ? 'Pausado' : 'Publicado'}
					{#if grupo.link.startsWith('https://chat.whatsapp.com/')}
						· <a class="underline" href={grupo.link} target="_blank" rel="noopener noreferrer">WhatsApp <ExternalLink class="inline size-3"/></a>
					{/if}
				</p>
			</div>
			<p class="text-sm">Responsable · <strong>{grupo.responsable ?? 'Sin asignar'}</strong></p>
			<div class="grid grid-cols-3 gap-1 rounded-xl bg-[#eff3fa] p-2 text-xs min-[370px]:p-3 min-[370px]:text-sm text-navy">
				<div><strong class="block text-xl">{grupo.activos}</strong>En equipo</div>
				<div><strong class="block text-xl">{grupo.disponibles}</strong>Disponibles</div>
				<div><strong class="block text-xl">{grupo.pendientes}</strong>Pendientes</div>
			</div>
			<div class="flex flex-wrap gap-2">
				<Button class="min-h-11 flex-1 bg-[#4c6393] text-white hover:bg-[#3f5582]" onclick={() => { equipoId = grupo.id; verLista = true; }}>
					<Users class="size-4"/>Ver integrantes
				</Button>
				<Button class="min-h-11" variant="secondary" onclick={() => abrir(grupo)}><Pencil class="size-4"/>Editar</Button>
			</div>
		</div>
	{:else}
		<p class="text-sm text-muted">Creá el primer equipo para que la gente pueda anotarse por ciudad y área.</p>
	{/each}
</section>
<Dialog bind:open title={actual ? 'Editar equipo' : 'Crear equipo'}>
	<form method="POST" action="?/grupo" class="grid gap-4" use:enhance={({cancel}) => {
		if (guardando) return cancel();
		if (!zona || !area) { error = 'Elegí una ciudad y un área.'; return cancel(); }
		guardando = true;
		return async ({result, update}) => {
			guardando = false;
			if (result.type === 'success') {
				open = false;
				await update();
				toast.success('Equipo guardado.');
			} else error = result.type === 'failure' ? String(result.data?.error) : 'No se pudo guardar el equipo.';
		};
	}}>
		<input type="hidden" name="id" value={actual?.id ?? ''}/>
		<Field label="Nombre del equipo" required>
			{#snippet children({id})}<Input {id} name="nombre" required minlength={3} maxlength={90} value={actual?.nombre ?? ''} placeholder="Ej. Minga del barrio San José"/>{/snippet}
		</Field>
		<input type="hidden" name="zonaK" value={zona}/>
		<input type="hidden" name="categoria" value={area}/>
		{#if actual?.zonaK}
			<p>Ciudad · {opciones.find(z => z.id === zona)?.nombre}</p>
		{:else}
			<SelectorZona {opciones} valor={zona} alElegir={k => { zona = k; area = ''; responsable = 'ninguno'; }}/>
		{/if}
		{#if actual?.categoria && esCategoria(area)}
			<p>Área · {CATEGORIAS[area]}</p>
		{:else}
			<Select ariaLabel="Área de trabajo" items={areas} bind:value={area} onValueChange={() => responsable = 'ninguno'} disabled={!zona} placeholder="Elegí el área de trabajo"/>
		{/if}
		<input type="hidden" name="responsableId" value={responsable === 'ninguno' ? '' : responsable}/>
		<Field label="Responsable del equipo">
			{#snippet children({id})}
				<Select {id} items={referentes} bind:value={responsable} disabled={!area || !zona}/>
			{/snippet}
		</Field>
		<label class="grid gap-2 text-sm">¿Qué ayuda necesitan?
			<textarea class="rounded-xl border border-border p-3 text-base" rows="2" maxlength="220" name="descripcion" value={actual?.descripcion ?? ''} placeholder="Contá qué van a hacer y cuándo."></textarea>
		</label>
		<Field label="Invitación de WhatsApp (opcional)">
			{#snippet children({id})}<Input {id} type="url" name="link" value={actual?.link ?? ''} placeholder="https://chat.whatsapp.com/…"/>{/snippet}
		</Field>
		<p class="text-sm text-muted">El enlace es privado. Desde Voluntarios podés enviar la invitación a cada persona.</p>
		<label class="flex min-h-11 items-center gap-3"><input class="size-5 accent-[#4c6393]" name="visible" type="checkbox" checked={!actual?.oculto}/>Aceptar inscripciones</label>
		{#if error}<p role="alert" class="text-danger">{error}</p>{/if}
		<div class="flex gap-2">
			<Button variant="ghost" type="button" onclick={() => open = false}>Cancelar</Button>
			<Button class="flex-1 bg-[#4c6393] text-white hover:bg-[#3f5582]" type="submit" pending={guardando}>Guardar equipo</Button>
		</div>
	</form>
</Dialog>

<Dialog bind:open={verLista} title={seleccionado?.nombre ?? 'Integrantes'}>
	{#if seleccionado}
		<p class="text-sm text-muted">Responsable · {seleccionado.responsable ?? 'Sin asignar'}</p>
		{#if !seleccionado.miembros.length}
			<p class="py-5">Todavía no hay inscripciones para este equipo.</p>
		{:else}
			{#each [false, true] as confirmado}
				{@const lista = seleccionado.miembros.filter(m => (m.estado === 'activo') === confirmado)}
				{#if lista.length}
					<h3 class="mt-5 font-bold text-navy">{confirmado ? 'En el equipo' : 'Por confirmar'} · {lista.length}</h3>
					{#if confirmado}
						<p class="my-2 text-sm text-muted">Con disponibilidad declarada · {seleccionado.disponibles}. Sin horario informado · {lista.filter(m => !m.disponibilidad).length}</p>
					{/if}
					{#each lista as m (m.id)}
						<div class="flex flex-wrap items-center justify-between gap-2 border-b border-border py-3">
							<div class="min-w-0 break-words">
								<strong>{m.nombre}</strong>
								<p class="text-sm text-muted">{m.disponibilidad || 'Sin horario informado'}</p>
							</div>
							{#if !confirmado && m.puedeConfirmar}
								<form method="POST" action="?/confirmar" use:enhance={({cancel}) => {
									if (procesando) return cancel();
									procesando = m.id;
									return async ({result,update}) => {
										try {
											if (result.type === 'success') {
												await update();
											} else toast.error(result.type === 'failure' ? String(result.data?.error) : 'No se pudo confirmar.');
										} finally { procesando = ''; }
									};
								}}>
									<input type="hidden" name="id" value={m.id}/>
									<input type="hidden" name="grupoId" value={seleccionado.id}/>
									<Button type="submit" pending={procesando === m.id} disabled={!!procesando} class="min-h-11 bg-[#4c6393] text-white hover:bg-[#3f5582]">Confirmar</Button>
								</form>
							{/if}
						</div>
					{/each}
				{/if}
			{/each}
		{/if}
	{/if}
	{#snippet footer()}<Button fullWidth variant="secondary" onclick={() => verLista = false}>Cerrar</Button>{/snippet}
</Dialog>
