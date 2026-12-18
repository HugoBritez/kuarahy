<script lang="ts">
  import type { Snippet } from "svelte";
  import Text from "../layout/Text.svelte";

  /** Sección de una ficha: título chico en mayúsculas y filas DetailRow adentro. */
  let { title, action, children }: { title: string; action?: Snippet; children: Snippet } = $props();
</script>

<section class="flex flex-col gap-3">
  <div class="flex items-center justify-between gap-3">
    <Text as="div" size="overline" role="heading" aria-level={3}>{title}</Text>
    {@render action?.()}
  </div>
  <dl class="flex flex-col gap-2 text-body">{@render children()}</dl>
</section>
