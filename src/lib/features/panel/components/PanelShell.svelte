<script lang="ts">
	import { page } from '$app/state';
	import { puede, type Acceso } from '#lib/features/permisos/permisos.js';
	import { Button } from '#lib/ui/index.js';
	import type { Snippet } from 'svelte';

	let {
		nombre,
		accesos = [],
		children
	}: { nombre: string; accesos?: Acceso[]; children: Snippet } = $props();

	const enlaces = $derived.by(() => {
		const items: { href: string; etiqueta: string }[] = [{ href: '/panel', etiqueta: 'Resumen' }];
		if (puede(accesos, 'pedidos.ver')) {
			items.push({ href: '/panel/pedidos', etiqueta: 'Pedidos de familias' });
		}
		if (puede(accesos, 'voluntarios.ver')) {
			items.push({ href: '/panel/voluntarios', etiqueta: 'Voluntarios' });
		}
		if (
			puede(accesos, 'lugares.editar') ||
			puede(accesos, 'lugares.ver_contactos') ||
			puede(accesos, 'grupos.editar')
		) {
			items.push({ href: '/panel/lugares', etiqueta: 'Lugares y canales' });
		}
		if (puede(accesos, 'equipo.gestionar')) {
			items.push({ href: '/panel/equipo', etiqueta: 'Equipo y permisos' });
		}
		return items;
	});

	function esActivo(href: string, actual: string): boolean {
		if (href === '/panel') return actual === '/panel';
		return actual === href || actual.startsWith(`${href}/`);
	}
</script>

<svelte:head>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="border-b border-border bg-surface">
	<div class="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-3 sm:px-6">
		<div class="flex items-center justify-between gap-3">
			<div class="flex items-center gap-2">
				<a href="/panel" class="text-base font-extrabold tracking-tight text-navy">
					Panel de coordinación
				</a>
				<a
					href="/"
					class="rounded-full bg-default/70 px-2.5 py-0.5 text-xs font-medium text-navy hover:bg-default"
				>
					← Mapa público
				</a>
			</div>

			<div class="flex min-w-0 items-center gap-2">
				<span class="truncate text-xs font-medium text-muted sm:text-sm">{nombre}</span>
				<form method="POST" action="/salir">
					<Button type="submit" variant="ghost" size="sm">Salir</Button>
				</form>
			</div>
		</div>

		{#if enlaces.length > 1}
			<nav
				aria-label="Secciones del panel"
				class="-mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none]"
			>
				{#each enlaces as item (item.href)}
					{@const activo = esActivo(item.href, page.url.pathname)}
					<a
						href={item.href}
						aria-current={activo ? 'page' : undefined}
						class="press shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors {activo
							? 'bg-[#4c6393] text-white shadow-2xs'
							: 'bg-background text-navy hover:bg-default'}"
					>
						{item.etiqueta}
					</a>
				{/each}
			</nav>
		{/if}
	</div>
</div>

<main class="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-5 sm:px-6">
	{@render children()}
</main>
