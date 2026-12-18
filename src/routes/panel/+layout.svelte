<script lang="ts">
	import PanelShell from '#lib/features/panel/components/PanelShell.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();
</script>

<PanelShell nombre={data.usuario.nombre}>
	{@render children()}
</PanelShell>
