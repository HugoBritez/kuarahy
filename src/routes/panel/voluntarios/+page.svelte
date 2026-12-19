<script lang="ts">
	import PanelVoluntariosView from '#lib/features/voluntarios/views/PanelVoluntariosView.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Voluntarios · Panel Kuarahy</title>
</svelte:head>

<PanelVoluntariosView {data} />
