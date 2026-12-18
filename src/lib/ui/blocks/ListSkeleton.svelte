<script lang="ts">
  import Skeleton from "../components/Skeleton.svelte";

  let { rows = 8, label = "Cargando" }: { rows?: number; label?: string } = $props();
</script>

<div class="flex flex-col gap-2 rounded-panel bg-surface-secondary p-2.5" aria-busy="true" aria-label={label}>
  {#each Array.from({ length: rows }, (_, i) => i) as i (i)}
    <Skeleton class="h-10" />
  {/each}
</div>
