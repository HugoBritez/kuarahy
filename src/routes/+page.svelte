<script lang="ts">
	import EmergenciaView from '#lib/features/emergencia/views/EmergenciaView.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Kuarahy · Emergencia nacional — Voluntariado en Asunción y Central</title>
	<meta
		name="description"
		content="Dónde hacen falta voluntarios por ciudad y barrio en Asunción y Central, inscripción rápida en 12 áreas y envío privado de pedidos de familias."
	/>
</svelte:head>

<EmergenciaView {data} />
