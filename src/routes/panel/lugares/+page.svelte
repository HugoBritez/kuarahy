<script lang="ts">
	import PanelLugaresView from '#lib/features/emergencia/views/PanelLugaresView.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Lugares y canales · Panel Kuarahy</title>
</svelte:head>

<PanelLugaresView {data} />
