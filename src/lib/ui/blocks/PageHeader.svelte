<script lang="ts">
  import type { Snippet } from "svelte";
  import Heading from "../layout/Heading.svelte";
  import Text from "../layout/Text.svelte";
  import { cn } from "../utils.js";

  /** Título de la pantalla con su contexto y las acciones a la derecha. */
  let {
    title,
    description,
    eyebrow,
    actions,
    class: className,
  }: { title: string; description?: string; eyebrow?: string; actions?: Snippet; class?: string } = $props();
</script>

<header class={cn("flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between", className)}>
  <div class="flex min-w-0 flex-col gap-1">
    {#if eyebrow}<Text size="overline" tone="accent">{eyebrow}</Text>{/if}
    <Heading level={1} truncate>{title}</Heading>
    {#if description}<Text tone="muted" class="max-w-prose">{description}</Text>{/if}
  </div>
  {#if actions}<div class="flex shrink-0 flex-wrap items-center gap-2">{@render actions()}</div>{/if}
</header>
