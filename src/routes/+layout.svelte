<script lang="ts">
	import '../app.css';
	import Creditos from '#lib/shared/Creditos.svelte';
	import { page } from '$app/state';
	import { Toaster } from '#lib/ui/index.js';
	import { Sun } from '@lucide/svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href="/icons/kuarahy.svg" />
	<link rel="manifest" href="/manifest.webmanifest" />
	<link rel="apple-touch-icon" href="/icons/180.png" />
	<meta name="theme-color" content="#4c6393" />
</svelte:head>

<div class="flex min-h-dvh flex-col bg-background text-foreground">
	{#if page.url.pathname !== '/' && !page.url.pathname.startsWith('/panel')}
		<header class="bg-civic-bar text-white shadow-xs">
			<div class="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
				<a
					href="/"
					class="inline-flex items-center gap-2 text-sm font-bold tracking-tight text-white hover:opacity-95 focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:outline-none rounded-md"
				>
					<span
						class="inline-flex size-7 items-center justify-center rounded-full bg-white/15 ring-1 ring-white/30"
						aria-hidden="true"
					>
						<Sun class="size-4 text-amber-200" />
					</span>
					<span>Kuarahy</span>
					<span class="hidden font-normal text-white/80 sm:inline">· Emergencia nacional</span>
				</a>

				<nav aria-label="Navegación rápida" class="flex items-center gap-3 text-xs sm:gap-4 sm:text-sm">
					<a href="/#mapa" class="font-medium text-white/90 hover:text-white hover:underline">Mapa</a>
					<a href="/?vista=equipos" class="font-medium text-white/90 hover:text-white hover:underline">
						Sumarme
					</a>
					<a
						href="/panel"
						class="rounded-full bg-white/14 px-3 py-1 font-medium text-white ring-1 ring-white/25 transition-colors hover:bg-white/22"
					>
						Coordinación
					</a>
				</nav>
			</div>
		</header>
	{/if}

	<div class="flex flex-1 flex-col">
		{@render children()}
	</div>

	{#if page.url.pathname !== '/' && !page.url.pathname.startsWith('/panel')}
		<Creditos />
	{/if}
</div>
<Toaster />
