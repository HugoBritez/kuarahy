<script lang="ts">
	import EntrarView from '#lib/features/acceso/views/EntrarView.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Entrar · Kuarahy</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<EntrarView error={data.error} />
