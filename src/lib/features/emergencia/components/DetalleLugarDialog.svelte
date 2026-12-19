<script lang="ts">
	import { enhance } from '$app/forms';
	import { refreshAll } from '$app/navigation';
	import type { LugarPublico } from '../emergencia.server';
	import {
		armarLinkMaps,
		claseChipTarea,
		claseEstadoNovedad,
		tiempoRelativo
	} from '#lib/shared/coordenadas.js';
	import { Button, Dialog, Field, Input, Textarea, toast } from '#lib/ui/index.js';
	import { fieldClass } from '#lib/ui/utils.js';
	import { CheckCircle2, ExternalLink, HandHeart, MessageSquarePlus, RefreshCw } from '@lucide/svelte';

	interface Props {
		open: boolean;
		regreso?: string;
		lugar: LugarPublico | null;
		nombreTipoTarea: Record<string, string>;
		nombreZona: Record<string, string>;
		nombreBarrio: Record<number, string>;
		estadosNovedad: { k: string; nombre: string }[];
		yaMarcoVoy: boolean;
		onMarcarVoyLocal: (lugarId: string) => void;
		onInscribirVoluntarioAqui: (lugar: LugarPublico) => void;
		onSelectBarrio?: (barrioId: number) => void;
	}

	let {
		open = $bindable(false),
		regreso = 'Volver',
		lugar,
		nombreTipoTarea,
		nombreZona,
		nombreBarrio,
		estadosNovedad,
		yaMarcoVoy,
		onMarcarVoyLocal,
		onInscribirVoluntarioAqui,
		onSelectBarrio
	}: Props = $props();

	let mostrarFormNovedad = $state(false);
	let enviandoVoy = $state(false);
	let enviandoSigue = $state(false);
	let enviandoNovedad = $state(false);
	let errorAccion = $state<string | null>(null);

	let estadoK = $state('novedad');
	let textoNovedad = $state('');
	let fuenteNovedad = $state('');

	const FUENTES_RAPIDAS = [
		'Estuve en el lugar',
		'Hablé con quienes coordinan',
		'Red oficial de la organización'
	];

	$effect(() => {
		if (lugar) {
			mostrarFormNovedad = false;
			errorAccion = null;
			textoNovedad = '';
			fuenteNovedad = '';
			estadoK = 'novedad';
		}
	});

	const etiquetaEstado = $derived(Object.fromEntries(estadosNovedad.map((e) => [e.k, e.nombre])));

	const urlMapa = $derived.by(() => {
		if (!lugar) return null;
		if (lugar.mapaUrl) return lugar.mapaUrl;
		if (lugar.lat != null && lugar.lng != null) return armarLinkMaps(lugar.lat, lugar.lng);
		return null;
	});
</script>

<Dialog
	bind:open
	size="lg"
	title={lugar?.nombre ?? 'Detalle del lugar'}
	description={lugar
		? [
				lugar.zonaK ? (nombreZona[lugar.zonaK] ?? lugar.zonaK) : null,
				lugar.barrioId != null
					? (nombreBarrio[lugar.barrioId] ?? null)
					: (lugar.barrioOtro ?? null)
			]
				.filter(Boolean)
				.join(' · ')
		: undefined}
>
	{#if lugar}
		<div class="flex flex-col gap-4 pb-2">
			<!-- Chips superiores -->
			<div class="flex flex-wrap items-center justify-between gap-2">
				<div class="flex flex-wrap items-center gap-1.5">
					<span
						class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold {claseChipTarea(
							lugar.tipoK
						)}"
					>
						{nombreTipoTarea[lugar.tipoK] ?? lugar.tipoK}
					</span>
					{#if lugar.verificado}
						<span
							class="inline-flex items-center gap-1 rounded-full bg-[#e3f2e8] px-2.5 py-0.5 text-xs font-semibold text-[#235335]"
						>
							<CheckCircle2 class="size-3.5" />
							Verificado
						</span>
					{/if}
					{#if lugar.estado === 'cerrado'}
						<span
							class="inline-flex items-center rounded-full bg-default px-2.5 py-0.5 text-xs font-semibold text-muted"
						>
							Terminó
						</span>
					{/if}
				</div>
				<span class="text-xs text-muted">
					Actualizado {tiempoRelativo(lugar.actualizado)}
				</span>
			</div>

			<!-- Ubicación / dirección -->
			{#if lugar.direccion || urlMapa || lugar.barrioId != null}
				<div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
					{#if lugar.barrioId != null}
						<button
							type="button"
							onclick={() => {
								if (lugar?.barrioId != null) {
									onSelectBarrio?.(lugar.barrioId);
									open = false;
								}
							}}
							class="cursor-pointer font-medium text-navy underline hover:text-[#4c6393]"
						>
							{nombreBarrio[lugar.barrioId]}
						</button>
					{/if}
					{#if lugar.direccion}
						<span>{lugar.barrioId != null ? `· ${lugar.direccion}` : lugar.direccion}</span>
					{/if}
					{#if urlMapa}
						<a
							href={urlMapa}
							target="_blank"
							rel="noopener noreferrer"
							class="inline-flex items-center gap-1 font-semibold text-[#4c6393] underline underline-offset-2 hover:text-navy"
						>
							Abrir en Google Maps
							<ExternalLink class="size-3" />
						</a>
					{/if}
				</div>
			{/if}

			<!-- Qué necesitan -->
			{#if lugar.queNecesitan}
				<p class="text-sm leading-relaxed text-foreground">
					{lugar.queNecesitan}
				</p>
			{/if}

			<!-- Historial de novedades (estilo línea vertical de Emergencia nacional) -->
			{#if lugar.novedades.length > 0}
				<section aria-label="Historial de novedades" class="flex flex-col gap-2.5">
					<h3 class="text-xs font-bold tracking-wider text-muted uppercase">
						Historial del lugar ({lugar.novedades.length})
					</h3>
					<ul class="flex flex-col gap-2.5">
						{#each lugar.novedades as nov (nov.id)}
							<li class="border-l-2 border-[#cbd5e1] py-0.5 ps-3 text-sm leading-relaxed">
								<span class={claseEstadoNovedad(nov.estadoK)}>
									{etiquetaEstado[nov.estadoK] ?? nov.estadoK}:
								</span>
								<span class="text-foreground/95"> {nov.texto}</span>
								<span class="ms-1 text-xs text-muted">· {tiempoRelativo(nov.creado)}</span>
							</li>
						{/each}
					</ul>
				</section>
			{/if}

			<!-- Metadatos del punto -->
			<dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-2xl bg-background/70 p-3.5 text-xs sm:text-sm">
				{#if lugar.horario}
					<dt class="font-semibold text-muted">Horario</dt>
					<dd class="text-foreground">{lugar.horario}</dd>
				{/if}
				{#if lugar.quienes}
					<dt class="font-semibold text-muted">Lo lleva</dt>
					<dd class="font-medium text-navy">{lugar.quienes}</dd>
				{/if}
				{#if lugar.fuente}
					<dt class="font-semibold text-muted">Fuente</dt>
					<dd class="text-muted">{lugar.fuente}</dd>
				{/if}
				<dt class="font-semibold text-muted">«Voy a ir»</dt>
				<dd class="text-foreground">
					{lugar.voyAIr > 0
						? `${lugar.voyAIr} ${lugar.voyAIr === 1 ? 'persona avisó que va' : 'personas avisaron que van'}`
						: 'Sé la primera persona en avisar que vas'}
				</dd>
			</dl>

			<!-- Invitación rápida a dejar contacto privado con coordinación -->
			<div class="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#cbd5e1] bg-[#e7edf8]/65 px-3.5 py-2.5 text-xs">
				<p class="text-[#263f6b]">
					{yaMarcoVoy
						? 'Gracias por sumarte. Si querés que te contacten para próximas tareas, podés anotarte.'
						: 'Podés avisar que vas sin registrarte. Si querés que coordinación te contacte, anotate.'}
				</p>
				<button
					type="button"
					onclick={() => {
						open = false;
						onInscribirVoluntarioAqui(lugar);
					}}
					class="cursor-pointer font-bold text-[#4c6393] underline underline-offset-2 hover:text-navy"
				>
					Anotarme para ayudar acá →
				</button>
			</div>

			{#if errorAccion}
				<p class="rounded-xl bg-danger-soft px-3 py-2 text-xs text-danger-soft-foreground" role="alert">
					{errorAccion}
				</p>
			{/if}

			<!-- Las 3 acciones clave requeridas en la v1: Voy a ir, Contar novedad, Sigue igual -->
			<div class="flex flex-wrap items-center gap-2 pt-1">
				<form
					method="POST"
					action="/?/voyAIr"
					use:enhance={({ cancel }) => {
						if (!navigator.onLine) {
							cancel();
							errorAccion = 'Sin conexión. No se envió nada. Volvé a intentar cuando tengas señal.';
							return;
						}
						enviandoVoy = true;
						errorAccion = null;
						return async ({ result }) => {
							enviandoVoy = false;
							if (result.type === 'error') {
								errorAccion = 'No se pudo confirmar el envío. Comprobá la conexión y verificá el estado antes de repetirlo.';
							} else if (result.type === 'success') {
								onMarcarVoyLocal(lugar.id);
								toast.success('¡Gracias! Anotamos que vas a ir a dar una mano.');
								await refreshAll();
							} else if (result.type === 'failure') {
								errorAccion =
									(result.data as { error?: string } | undefined)?.error ??
									'No pudimos registrar tu aviso.';
							}
						};
					}}
				>
					<input type="hidden" name="lugarId" value={lugar.id} />
					<button
						type="submit"
						disabled={enviandoVoy || yaMarcoVoy}
						class="press inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full bg-[#4c6393] px-4 py-2 text-xs font-bold tracking-wider text-white uppercase shadow-2xs hover:bg-[#3e5380] focus-visible:focus-ring disabled:opacity-60"
					>
						<HandHeart class="size-3.5" />
						{yaMarcoVoy ? 'Ya avisaste que vas' : enviandoVoy ? 'Anotando…' : 'Voy a ir'}
					</button>
				</form>

				<button
					type="button"
					onclick={() => (mostrarFormNovedad = !mostrarFormNovedad)}
					class="press inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border border-[#4c6393] bg-white px-4 py-2 text-xs font-bold tracking-wider text-navy uppercase hover:bg-default/40 focus-visible:focus-ring"
				>
					<MessageSquarePlus class="size-3.5" />
					Contar novedad
				</button>

				<form
					method="POST"
					action="/?/sigueIgual"
					use:enhance={({ cancel }) => {
						if (!navigator.onLine) {
							cancel();
							errorAccion = 'Sin conexión. No se envió nada. Volvé a intentar cuando tengas señal.';
							return;
						}
						enviandoSigue = true;
						errorAccion = null;
						return async ({ result }) => {
							enviandoSigue = false;
							if (result.type === 'error') {
								errorAccion = 'No se pudo confirmar el envío. Comprobá la conexión y verificá el estado antes de repetirlo.';
							} else if (result.type === 'success') {
								toast.success('Confirmado: el lugar sigue necesitando voluntarios.');
								await refreshAll();
							} else if (result.type === 'failure') {
								errorAccion =
									(result.data as { error?: string } | undefined)?.error ??
									'No pudimos guardar la confirmación.';
							}
						};
					}}
				>
					<input type="hidden" name="lugarId" value={lugar.id} />
					<button
						type="submit"
						disabled={enviandoSigue}
						class="inline-flex min-h-10 cursor-pointer items-center gap-1 px-2 text-xs font-medium text-muted underline underline-offset-3 hover:text-navy disabled:opacity-50"
					>
						<RefreshCw class="size-3.5" />
						{enviandoSigue ? 'Confirmando…' : 'Sigue igual'}
					</button>
				</form>
			</div>

			<!-- Formulario desplegable para contar una novedad -->
			{#if mostrarFormNovedad}
				<form
					method="POST"
					action="/?/contarNovedad"
					class="flex flex-col gap-3 rounded-2xl border border-border bg-background/80 p-4"
					use:enhance={({ cancel }) => {
						if (!navigator.onLine) {
							cancel();
							errorAccion = 'Sin conexión. No se envió nada. Volvé a intentar cuando tengas señal.';
							return;
						}
						enviandoNovedad = true;
						errorAccion = null;
						return async ({ result }) => {
							enviandoNovedad = false;
							if (result.type === 'error') {
								errorAccion = 'No se pudo confirmar el envío. Comprobá la conexión y verificá el estado antes de repetirlo.';
							} else if (result.type === 'success') {
								mostrarFormNovedad = false;
								textoNovedad = '';
								fuenteNovedad = '';
								toast.success('Novedad publicada en el historial del lugar.');
								await refreshAll();
							} else if (result.type === 'failure') {
								errorAccion =
									(result.data as { error?: string } | undefined)?.error ??
									'Revisá los datos de la novedad.';
							}
						};
					}}
				>
					<input type="hidden" name="lugarId" value={lugar.id} />

					<Field label="¿Cómo está el lugar ahora?" required>
						{#snippet children({ id })}
							<select {id} name="estadoK" class={fieldClass} bind:value={estadoK}>
								{#each estadosNovedad as est (est.k)}
									<option value={est.k}>{est.nombre}</option>
								{/each}
							</select>
						{/snippet}
					</Field>

					<Field
						label="Qué novedad hay"
						description="No incluyas cédulas, alias bancarios ni direcciones de casas particulares."
						required
					>
						{#snippet children({ id })}
							<Textarea
								{id}
								name="texto"
								rows={3}
								bind:value={textoNovedad}
								required
								placeholder="Ej.: Ya completaron el turno de la mañana, pero de 15 a 19 h necesitan 8 personas más para armar kits."
							/>
						{/snippet}
					</Field>

					<Field label="Fuente del dato">
						{#snippet children({ id })}
							<div class="flex flex-col gap-2">
								<div class="flex flex-wrap gap-1.5">
									{#each FUENTES_RAPIDAS as f (f)}
										<button
											type="button"
											onclick={() => (fuenteNovedad = f)}
											class="cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium transition-colors {fuenteNovedad ===
											f
												? 'border-[#4c6393] bg-[#4c6393] text-white'
												: 'border-border bg-white text-foreground hover:bg-default/50'}"
										>
											{f}
										</button>
									{/each}
								</div>
								<Input
									{id}
									name="fuente"
									bind:value={fuenteNovedad}
									placeholder="Cómo lo sabés (ej. estuve recién, publicación oficial…)"
								/>
							</div>
						{/snippet}
					</Field>

					<div class="flex justify-end gap-2">
						<Button
							type="button"
							variant="ghost"
							size="sm"
							onclick={() => (mostrarFormNovedad = false)}
						>
							Cancelar
						</Button>
						<Button type="submit" size="sm" pending={enviandoNovedad}>Publicar novedad</Button>
					</div>
				</form>
			{/if}
		</div>
	{/if}
	{#snippet footer()}
		<Button fullWidth variant="secondary" onclick={() => open = false}>{regreso}</Button>
	{/snippet}
</Dialog>
