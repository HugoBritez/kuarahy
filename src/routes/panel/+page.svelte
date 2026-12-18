<script lang="ts">
	import InicioView from '#lib/features/panel/views/InicioView.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Panel · Kuarahy</title>
</svelte:head>

<InicioView {data} />
