<script lang="ts">
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import { Toaster } from '#lib/ui/index.js';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<div class="flex min-h-dvh flex-col">
	<div class="flex flex-1 flex-col">
		{@render children()}
	</div>

	<footer class="border-t border-border px-6 py-5 text-xs text-muted">
		<div class="mx-auto flex max-w-md flex-col gap-1.5">
			<p>
				Kuarahy nació como iniciativa de la
				<a
					class="font-medium underline"
					href="https://www.accioncatolicapy.com"
					target="_blank"
					rel="noopener noreferrer">Acción Católica del Paraguay</a
				>.
			</p>
			<p>
				Hecho con
				<a class="underline" href="https://svelte.dev" target="_blank" rel="noopener noreferrer"
					>Svelte</a
				>,
				<a class="underline" href="https://bits-ui.com" target="_blank" rel="noopener noreferrer"
					>Bits UI</a
				>,
				<a class="underline" href="https://tailwindcss.com" target="_blank" rel="noopener noreferrer"
					>Tailwind CSS</a
				>,
				<a class="underline" href="https://lucide.dev" target="_blank" rel="noopener noreferrer"
					>Lucide</a
				>
				e
				<a class="underline" href="https://rsms.me/inter/" target="_blank" rel="noopener noreferrer"
					>Inter</a
				>.
			</p>
		</div>
	</footer>
</div>
<Toaster />
