<script lang="ts">
  import type { Snippet } from "svelte";
  import { Popover } from "bits-ui";
  import { cn, overlayClass } from "../utils.js";

  type Props = {
    open?: boolean;
    trigger: Snippet<[{ props: Record<string, unknown> }]>;
    children: Snippet;
    side?: "top" | "bottom" | "left" | "right";
    align?: "start" | "center" | "end";
    class?: string;
  };

  let { open = $bindable(false), trigger, children, side = "bottom", align = "center", class: className }: Props =
    $props();
</script>

<Popover.Root bind:open>
  <Popover.Trigger>
    {#snippet child({ props })}{@render trigger({ props })}{/snippet}
  </Popover.Trigger>
  <Popover.Portal>
    <Popover.Content {side} {align} sideOffset={8} collisionPadding={8} class={cn(overlayClass, "w-72 p-4", className)}>
      {@render children()}
    </Popover.Content>
  </Popover.Portal>
</Popover.Root>
