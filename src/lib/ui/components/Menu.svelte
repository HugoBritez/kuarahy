<script lang="ts">
  import type { Snippet } from "svelte";
  import { DropdownMenu } from "bits-ui";
  import { cn, itemClass, overlayClass } from "../utils.js";
  import type { MenuEntry } from "../types.js";

  type Props = {
    items: MenuEntry[];
    trigger: Snippet<[{ props: Record<string, unknown> }]>;
    align?: "start" | "center" | "end";
    class?: string;
  };

  let { items, trigger, align = "end", class: className }: Props = $props();
</script>

<DropdownMenu.Root>
  <DropdownMenu.Trigger>
    {#snippet child({ props })}{@render trigger({ props })}{/snippet}
  </DropdownMenu.Trigger>
  <DropdownMenu.Portal>
    <DropdownMenu.Content {align} sideOffset={6} collisionPadding={8} class={cn(overlayClass, "min-w-48 p-1", className)}>
      {#each items as item, i (i)}
        {#if item === "separator"}
          <DropdownMenu.Separator class="mx-2 my-1 h-px bg-separator" />
        {:else}
          {@const Icon = item.icon}
          <DropdownMenu.Item
            disabled={item.disabled}
            onSelect={item.onSelect}
            class={cn(itemClass, item.danger && "text-danger data-highlighted:bg-danger-soft")}
          >
            {#snippet child({ props })}
              {#if item.href}
                <a href={item.href} {...props}>
                  {#if Icon}<Icon class="size-4 shrink-0 text-current opacity-70" />{/if}
                  <span class="flex-1">{item.label}</span>
                  {#if item.shortcut}<span class="text-xs text-muted">{item.shortcut}</span>{/if}
                </a>
              {:else}
                <div {...props}>
                  {#if Icon}<Icon class="size-4 shrink-0 text-current opacity-70" />{/if}
                  <span class="flex-1">{item.label}</span>
                  {#if item.shortcut}<span class="text-xs text-muted">{item.shortcut}</span>{/if}
                </div>
              {/if}
            {/snippet}
          </DropdownMenu.Item>
        {/if}
      {/each}
    </DropdownMenu.Content>
  </DropdownMenu.Portal>
</DropdownMenu.Root>
