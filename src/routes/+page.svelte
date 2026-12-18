<script lang="ts">
	import { Button, Card, Chip, Input, toast } from '#lib/ui/index.js';
</script>

<main class="mx-auto flex max-w-md flex-col gap-4 p-6">
	<Card>
		<div class="flex flex-col gap-3 p-4">
			<Chip>kuarahy</Chip>
			<Input placeholder="Escribí algo…" />
			<Button onclick={() => toast.success('Funciona')}>Probar</Button>
		</div>
	</Card>
</main>
