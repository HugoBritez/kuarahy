<script lang="ts">
	import EquipoView from '#lib/features/equipo/views/EquipoView.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Equipo · Kuarahy</title>
</svelte:head>

<EquipoView {data} {form} />
