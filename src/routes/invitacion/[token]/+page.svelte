<script lang="ts">
	import InvitacionView from '#lib/features/equipo/views/InvitacionView.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Invitación · Kuarahy</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<InvitacionView {data} {form} />
