<script lang="ts">
	import BotonGoogle from '#lib/componentes/BotonGoogle.svelte';
	import { Button } from '#lib/ui/index.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const coincide = $derived(data.sesion?.email.toLowerCase() === data.email);
	const donde = $derived([data.zona, data.categoria].filter(Boolean).join(' · ') || 'Todas las zonas');
</script>

<svelte:head>
	<title>Invitación · Kuarahy</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main class="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 p-6">
	<div class="flex flex-col gap-2">
		<h1 class="text-3xl font-semibold tracking-tight">Te invitaron a Kuarahy</h1>
		<p class="text-muted">Para sumarte al equipo coordinador.</p>
	</div>

	<dl class="flex flex-col gap-3 rounded-2xl border border-border p-4 text-sm">
		<div>
			<dt class="text-muted">Rol</dt>
			<dd class="font-medium">{data.rol}</dd>
		</div>
		<div>
			<dt class="text-muted">Dónde</dt>
			<dd class="font-medium">{donde}</dd>
		</div>
		<div>
			<dt class="text-muted">Para</dt>
			<dd class="font-medium break-all">{data.email}</dd>
		</div>
	</dl>

	{#if form?.mensaje}
		<p class="rounded-2xl bg-danger-soft p-4 text-sm text-danger-soft-foreground" role="alert">
			{form.mensaje}
		</p>
	{/if}

	{#if data.estado === 'aceptada'}
		<p>Esta invitación ya se usó.</p>
		<Button href="/panel" size="lg">Ir al panel</Button>
	{:else if data.estado === 'vencida'}
		<p>Esta invitación venció. Pedile a quien te invitó que te mande otra.</p>
	{:else if data.estado === 'revocada'}
		<p>Esta invitación se canceló. Si es un error, pedile a quien te invitó que te mande otra.</p>
	{:else if !data.sesion}
		<p class="text-sm text-muted">Entrá con la cuenta de Google de {data.email}.</p>
		<form method="POST" action="?/entrar">
			<BotonGoogle />
		</form>
	{:else if coincide}
		<form method="POST" action="?/aceptar">
			<Button type="submit" size="lg" class="w-full">Aceptar la invitación</Button>
		</form>
	{:else}
		<p class="text-sm">
			Entraste como <strong class="break-all">{data.sesion.email}</strong>, pero la invitación es
			para otra cuenta.
		</p>
		<form method="POST" action="?/entrar">
			<BotonGoogle texto="Entrar con otra cuenta de Google" />
		</form>
	{/if}
</main>
