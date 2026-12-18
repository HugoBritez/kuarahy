<script lang="ts">
  import { Select } from "bits-ui";
  import { Check, ChevronDown } from "@lucide/svelte";
  import { cn, fieldClass, itemClass, overlayClass } from "../utils.js";
  import type { ListItem } from "../types.js";

  type Props = {
    value?: string;
    items: ListItem[];
    placeholder?: string;
    disabled?: boolean;
    invalid?: boolean;
    name?: string;
    required?: boolean;
    id?: string;
    class?: string;
    onValueChange?: (value: string) => void;
  };

  let {
    value = $bindable(""),
    items,
    placeholder = "Elegí una opción",
    disabled,
    invalid = false,
    name,
    required,
    id,
    class: className,
    onValueChange,
  }: Props = $props();

  const selected = $derived(items.find((i) => i.value === value));
</script>

<Select.Root type="single" bind:value {items} {disabled} {name} {required} {onValueChange}>
  <Select.Trigger
    {id}
    aria-invalid={invalid || undefined}
    class={cn(fieldClass, "group flex cursor-pointer items-center justify-between gap-2 text-start", className)}
  >
    <span class={cn("truncate", !selected && "text-field-placeholder")}>{selected?.label ?? placeholder}</span>
    <ChevronDown class="size-4 shrink-0 text-muted transition-transform duration-200 group-data-[state=open]:rotate-180" />
  </Select.Trigger>
  <Select.Portal>
    <Select.Content
      sideOffset={6}
      collisionPadding={8}
      class={cn(overlayClass, "max-h-(--bits-select-content-available-height) w-(--bits-select-anchor-width) min-w-40 p-1.5")}
    >
      <Select.Viewport>
        {#each items as item (item.value)}
          <Select.Item value={item.value} label={item.label} disabled={item.disabled} class={itemClass}>
            {#snippet children({ selected })}
              <div class="flex min-w-0 flex-1 flex-col">
                <span class="truncate">{item.label}</span>
                {#if item.description}<span class="truncate text-xs text-muted">{item.description}</span>{/if}
              </div>
              {#if selected}<Check class="size-4 shrink-0 animate-in text-accent zoom-in-50 fade-in-0" />{/if}
            {/snippet}
          </Select.Item>
        {/each}
      </Select.Viewport>
    </Select.Content>
  </Select.Portal>
</Select.Root>
