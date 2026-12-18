<script lang="ts">
	import { Button } from '#lib/ui/index.js';
	import type { Snippet } from 'svelte';

	let { nombre, children }: { nombre: string; children: Snippet } = $props();
</script>

<svelte:head>
	<meta name="robots" content="noindex" />
</svelte:head>

<header class="border-b border-border px-4 py-3">
	<div class="mx-auto flex max-w-2xl items-center justify-between gap-3">
		<a href="/panel" class="font-semibold">Kuarahy</a>
		<div class="flex min-w-0 items-center gap-2">
			<span class="truncate text-sm text-muted">{nombre}</span>
			<form method="POST" action="/salir">
				<Button type="submit" variant="ghost" size="sm">Salir</Button>
			</form>
		</div>
	</div>
</header>

<main class="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 p-4">
	{@render children()}
</main>
