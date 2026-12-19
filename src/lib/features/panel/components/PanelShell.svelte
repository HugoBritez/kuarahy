<script lang="ts">
	import { page } from '$app/state';
	import { puede, type Acceso } from '#lib/features/permisos/permisos.js';
	import { PackageOpen, Menu, LogOut, Map, LayoutGrid, Inbox, Users, MapPin, ShieldCheck, Info } from '@lucide/svelte';
	import Creditos from '#lib/shared/Creditos.svelte';
	import { Dialog } from '#lib/ui/index.js';
	import type { Snippet } from 'svelte';

	let {
		nombre,
		accesos = [],
		children
	}: { nombre: string; accesos?: Acceso[]; children: Snippet } = $props();

	const enlaces = $derived.by(() => {
		const items: { href: string; etiqueta: string }[] = [{ href: '/panel', etiqueta: 'Resumen' }];
		if (puede(accesos, 'pedidos.ver')) {
			items.push({ href: '/panel/pedidos', etiqueta: 'Pedidos' });
		}
		if (puede(accesos, 'donaciones.ver')) items.push({ href: '/panel/donaciones', etiqueta: 'Donaciones' });
		if (puede(accesos, 'voluntarios.ver')) {
			items.push({ href: '/panel/voluntarios', etiqueta: 'Voluntarios' });
		}
		if (
			puede(accesos, 'lugares.editar') ||
			puede(accesos, 'lugares.ver_contactos') ||
			puede(accesos, 'grupos.editar')
		) {
			items.push({ href: '/panel/lugares', etiqueta: 'Lugares' });
		}
		if (puede(accesos, 'equipo.gestionar')) {
			items.push({ href: '/panel/equipo', etiqueta: 'Equipo' });
		}
		return items;
	});

	function esActivo(href: string, actual: string): boolean {
		if (href === '/panel') return actual === '/panel';
		return actual === href || actual.startsWith(`${href}/`);
	}
	const iconos = { '/panel/donaciones': PackageOpen, '/panel': LayoutGrid, '/panel/pedidos': Inbox, '/panel/voluntarios': Users, '/panel/lugares': MapPin, '/panel/equipo': ShieldCheck };
	let menu = $state(false);
	let creditos = $state(false);
</script>

<svelte:head>
	<meta name="robots" content="noindex" />
</svelte:head>

{#snippet navegacion()}
	<nav aria-label="Secciones del panel">
		{#each enlaces as item (item.href)}
			{@const Icono = iconos[item.href as keyof typeof iconos]}
			<a href={item.href} aria-current={esActivo(item.href, page.url.pathname) ? 'page' : undefined} onclick={() => menu = false}>
				<Icono size={17} />{item.etiqueta}
			</a>
		{/each}
	</nav>
{/snippet}
<div class="panel">
	<header>
		<a class="marca" href="/panel"><img src="/icons/kuarahy.svg" alt="" width="34" height="34" /><span>Kuarahy<small>Coordinación</small></span></a>
		<div class="desktop">{@render navegacion()}</div>
		<div class="acciones">
			<a href="/"><Map size={17}/>Mapa público</a>
			<button aria-label="Menú de coordinación" onclick={() => menu = true}><span class="avatar">{nombre.slice(0,1)}</span><Menu size={18}/></button>
		</div>
	</header>
	<main class:pedidos={page.url.pathname === '/panel/pedidos'}>{@render children()}</main>
</div>
<Dialog bind:open={menu} title={nombre} size="sm">
	<div class="menu">
		{@render navegacion()}
		<button onclick={() => { menu = false; creditos = true; }}><Info size={17}/>Créditos</button>
		<form method="POST" action="/salir"><button type="submit"><LogOut size={17}/>Cerrar sesión</button></form>
		<button onclick={() => menu = false}>Cerrar menú</button>
	</div>
</Dialog>
<Dialog bind:open={creditos} title="Créditos"><Creditos/><button class="p-3" onclick={() => creditos = false}>Volver</button></Dialog>
<style>
	.panel{background:#f4f6fa;color:#202e46;min-height:100dvh;--barra:74px}
	header,.marca,nav,nav a,.acciones,.acciones a,.acciones button,.menu button{display:flex;align-items:center;gap:9px}
	header{background:white;height:var(--barra);border-bottom:1px solid #dfe5ef;justify-content:space-between;padding:0 3.4vw}
	.marca{font-size:18px;font-weight:750;letter-spacing:-.6px;line-height:1.1}
	.marca img{border-radius:10px}
	small{display:block;font-size:11px;font-weight:500;letter-spacing:0;color:#65738b;margin-top:3px}
	nav,.acciones,.menu{font-size:14px;font-weight:550;color:#566681}
	nav{gap:3px}
	nav a,.menu button{padding:12px;border-radius:10px}
	nav a:hover,.menu button:hover{background:#f4f6fa}
	nav a[aria-current]{background:#e9effa;color:#3e5789;font-weight:650}
	.acciones{gap:22px;font-size:13px}
	button{cursor:pointer}
	.avatar{display:grid;place-items:center;width:32px;height:32px;border-radius:50%;background:#e7edf8;color:#3f5684;font-weight:700}
	.menu nav{flex-direction:column;align-items:stretch;border-bottom:1px solid #dfe5ef;padding-bottom:10px;margin-bottom:8px}
	main{display:flex;flex-direction:column;gap:24px;width:min(100%,1160px);margin:auto;padding:30px 3.4vw}
	main.pedidos{width:min(100%,1520px);height:calc(100dvh - var(--barra));padding-block:clamp(16px,3vh,36px);gap:0}
	@media(max-width:1180px){.desktop{display:none}.panel{--barra:62px}.acciones{gap:16px}}
	@media(max-width:740px){main.pedidos{padding:0}.acciones{font-size:12px}.marca{font-size:16px}}
</style>
