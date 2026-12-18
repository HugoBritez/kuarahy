<script lang="ts">
  import type { Snippet } from "svelte";
  import { Tooltip } from "bits-ui";
  import { cn, overlayClass } from "../utils.js";

  type Props = {
    content: string | Snippet;
    children: Snippet<[{ props: Record<string, unknown> }]>;
    side?: "top" | "bottom" | "left" | "right";
    delay?: number;
    class?: string;
  };

  let { content, children, side = "top", delay = 500, class: className }: Props = $props();
</script>

<Tooltip.Provider delayDuration={delay}>
  <Tooltip.Root>
    <Tooltip.Trigger>
      {#snippet child({ props })}{@render children({ props })}{/snippet}
    </Tooltip.Trigger>
    <Tooltip.Portal>
      <Tooltip.Content {side} sideOffset={6} class={cn(overlayClass, "max-w-xs rounded-control px-2.5 py-1.5 text-xs font-medium", className)}>
        {#if typeof content === "string"}{content}{:else}{@render content()}{/if}
      </Tooltip.Content>
    </Tooltip.Portal>
  </Tooltip.Root>
</Tooltip.Provider>
