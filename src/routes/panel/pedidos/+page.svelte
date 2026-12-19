<script lang="ts">
	import PanelPedidosView from '#lib/features/pedidos/views/PanelPedidosView.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Pedidos de familias · Panel Kuarahy</title>
</svelte:head>

<PanelPedidosView {data} {form} />
