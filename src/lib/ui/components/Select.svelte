<script lang="ts">
  import type { Snippet } from "svelte";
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
    ariaLabel?: string;
    leading?: Snippet;
    align?: "start" | "center" | "end";
    contentClass?: string;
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
    ariaLabel,
    leading,
    align = "start",
    contentClass,
    class: className,
    onValueChange,
  }: Props = $props();

  const selected = $derived(items.find((i) => i.value === value));
</script>

<Select.Root type="single" bind:value {items} {disabled} {name} {required} {onValueChange}>
  <Select.Trigger
    {id}
    aria-label={ariaLabel}
    aria-invalid={invalid || undefined}
    class={cn(fieldClass, "group flex min-w-0 cursor-pointer items-center justify-between gap-2 text-start", className)}
  >
    {@render leading?.()}
    <span class={cn("truncate", !selected && "text-field-placeholder")}>{selected?.label ?? placeholder}</span>
    <ChevronDown class="size-4 shrink-0 text-muted transition-transform duration-200 group-data-[state=open]:rotate-180" />
  </Select.Trigger>
  <Select.Portal>
    <Select.Content
      {align}
      sideOffset={8}
      collisionPadding={12}
      class={cn(overlayClass, "z-[80] w-(--bits-select-anchor-width) min-w-48 max-w-[calc(100vw-24px)] rounded-[20px] border border-[#dfe5ef] bg-white p-1.5 shadow-[0_8px_28px_rgba(25,45,80,0.16)]", contentClass)}
    >
      <Select.Viewport class="max-h-[min(20rem,calc(var(--bits-select-content-available-height)-16px))] overscroll-contain">
        {#each items as item (item.value)}
          <Select.Item value={item.value} label={item.label} disabled={item.disabled} class={cn(itemClass, "min-h-12 rounded-[14px] px-3.5 font-medium text-[#26364e] data-highlighted:bg-[#f3f5f9] data-selected:bg-[#e7edf8] data-selected:font-semibold data-selected:text-[#354f82]")}>
            {#snippet children({ selected })}
              <div class="flex min-w-0 flex-1 flex-col">
                <span class="break-words">{item.label}</span>
                {#if item.description}<span class="truncate text-xs text-muted">{item.description}</span>{/if}
              </div>
              {#if selected}<Check class="size-4 shrink-0 animate-in text-[#4c6393] zoom-in-50 fade-in-0" />{/if}
            {/snippet}
          </Select.Item>
        {/each}
      </Select.Viewport>
    </Select.Content>
  </Select.Portal>
</Select.Root>
