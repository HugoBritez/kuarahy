<script lang="ts">
	import { Select, Input } from '#lib/ui/index.js';
	import { productos, unidades, opciones } from './inventario';
	let {
		producto = $bindable(''),
		unidad = $bindable(''),
		cantidad = $bindable(),
		lista = Object.keys(productos),
		fijo = false,
		etiqueta = 'Cantidad',
		max = 999999
	}: {
		producto?: string;
		unidad?: string;
		cantidad?: number;
		lista?: string[];
		fijo?: boolean;
		etiqueta?: string;
		max?: number;
	} = $props();
</script>

{#if !fijo}
	<div class="grid gap-1.5">
		<label for="producto">Producto</label>
		<Select
			id="producto"
			items={opciones(lista)}
			bind:value={producto}
			placeholder="Elegí el producto"
		/>
	</div>
{/if}
<div class="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-end gap-3">
	<div class="grid gap-1.5">
		<label for="cantidad">{etiqueta}</label>
		<Input
			id="cantidad"
			name="cantidad"
			type="number"
			inputmode="numeric"
			min="1"
			{max}
			required
			placeholder="0"
			bind:value={cantidad}
		/>
	</div>
	{#if fijo}
		<span class="flex min-h-11 items-center">{unidad}</span>
	{:else}
		<div class="grid min-w-0 gap-1.5">
			<label for="unidad">Unidad</label>
			<Select id="unidad" items={opciones(unidades)} bind:value={unidad} placeholder="Elegí la unidad" />
		</div>
	{/if}
</div>
