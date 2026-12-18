<script lang="ts">
	import BotonGoogle from '#lib/componentes/BotonGoogle.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Entrar · Kuarahy</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main class="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 p-6">
	<div class="flex flex-col gap-2">
		<h1 class="text-3xl font-semibold tracking-tight">Entrar</h1>
		<p class="text-muted">
			Solo para el equipo coordinador. Para sumarte como voluntario no hace falta cuenta.
		</p>
	</div>

	{#if data.error}
		<p class="rounded-2xl bg-danger-soft p-4 text-sm text-danger-soft-foreground" role="alert">
			{data.error}
		</p>
	{/if}

	<form method="POST" action="?/google">
		<BotonGoogle />
	</form>
</main>
