<script lang="ts">
	import { Check, ChevronDown, MapPin, Search } from '@lucide/svelte';
	import { tick } from 'svelte';

	let { opciones, valor, alElegir, placeholder = 'Elegí una ciudad o zona' }: {
		opciones: { id: string; nombre: string; grupo: string }[];
		valor: string;
		alElegir: (id: string) => void;
		placeholder?: string;
	} = $props();

	let abierto = $state(false);
	let texto = $state('');
	let buscador = $state<HTMLInputElement>();
	let boton: HTMLButtonElement;
	const actual = $derived(opciones.find(o => o.id === valor));
	const normalizar = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
	const grupos = $derived.by(() => {
		const resultado = new Map<string, typeof opciones>();
		const filtro = normalizar(texto.trim());
		for (const o of opciones) {
			if (!normalizar(o.grupo + ' ' + o.nombre).includes(filtro)) continue;
			if (!resultado.has(o.grupo)) resultado.set(o.grupo, []);
			resultado.get(o.grupo)!.push(o);
		}
		return [...resultado];
	});

	async function alternar() {
		abierto = !abierto;
		texto = '';
		await tick();
		if (abierto) buscador?.focus();
		else boton?.focus({ preventScroll: true });
	}
</script>

<div class="rounded-2xl border border-border bg-surface">
	<button type="button" bind:this={boton} aria-expanded={abierto} onclick={alternar}
		class="flex min-h-12 w-full cursor-pointer items-center gap-2 px-3 text-left text-sm">
		<MapPin class="size-4 shrink-0 text-[#4c6393]" />
		<span class="flex-1 font-medium">{actual?.nombre ?? placeholder}</span>
		<ChevronDown class="size-4 {abierto ? 'rotate-180' : ''}" />
	</button>
	{#if abierto}
		<div class="px-2 pb-2">
			<label class="flex items-center gap-2 rounded-xl bg-field px-3">
				<Search class="size-4 shrink-0 text-muted" />
				<input type="search" aria-label="Buscar zona" placeholder="Buscar zona" bind:this={buscador}
					bind:value={texto} class="h-11 min-w-0 flex-1 text-base outline-none"
					onkeydown={(e) => {
						if (e.key === 'Enter') e.preventDefault();
						if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); alternar(); }
					}} />
			</label>
			{#key texto}
				<div data-no-drag class="max-h-[min(32dvh,16rem)] overflow-y-auto overscroll-contain">
					{#each grupos as [grupo, items] (grupo)}
						{#if grupo}<p class="px-2 pt-3 pb-1 text-xs font-semibold text-muted">{grupo}</p>{/if}
						{#each items as o (o.id)}
							<button type="button" aria-pressed={valor === o.id}
								class="flex min-h-11 w-full cursor-pointer items-center justify-between rounded-xl px-2 text-left text-sm hover:bg-default aria-pressed:bg-[#e7edf8] aria-pressed:text-[#263f6b]"
								onclick={() => { alElegir(o.id); alternar(); }}>
								{o.nombre}{#if valor === o.id}<Check class="size-4" />{/if}
							</button>
						{/each}
					{:else}
						<p class="p-3 text-sm text-muted">No encontramos esa zona. Probá con otro nombre.</p>
					{/each}
				</div>
			{/key}
		</div>
	{/if}
</div>
