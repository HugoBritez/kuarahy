<script lang="ts">
  import { Combobox } from "bits-ui";
  import { Check, ChevronsUpDown } from "@lucide/svelte";
  import { cn, fieldClass, itemClass, overlayClass } from "../utils.js";
  import type { ListItem } from "../types.js";

  /** Select con búsqueda. Filtra por la etiqueta sin importar tildes ni mayúsculas. */
  type Props = {
    value?: string;
    items: ListItem[];
    placeholder?: string;
    emptyText?: string;
    disabled?: boolean;
    invalid?: boolean;
    name?: string;
    id?: string;
    class?: string;
    onValueChange?: (value: string) => void;
  };

  let {
    value = $bindable(""),
    items,
    placeholder = "Buscar…",
    emptyText = "Sin resultados",
    disabled,
    invalid = false,
    name,
    id,
    class: className,
    onValueChange,
  }: Props = $props();

  let search = $state("");
  const normalize = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const filtered = $derived(search ? items.filter((i) => normalize(i.label).includes(normalize(search))) : items);
  const selected = $derived(items.find((i) => i.value === value));
</script>

<Combobox.Root
  type="single"
  bind:value
  items={filtered}
  {disabled}
  {name}
  onValueChange={(v) => {
    search = "";
    onValueChange?.(v);
  }}
  onOpenChange={(o) => {
    if (!o) search = "";
  }}
>
  <div class={cn("relative", className)}>
    <Combobox.Input
      {id}
      {placeholder}
      defaultValue={selected?.label}
      aria-invalid={invalid || undefined}
      oninput={(e) => (search = e.currentTarget.value)}
      class={cn(fieldClass, "pe-10")}
    />
    <Combobox.Trigger
      class="absolute inset-y-0 end-0 flex w-10 cursor-pointer items-center justify-center text-muted"
      aria-label="Ver opciones"
    >
      <ChevronsUpDown class="size-4" />
    </Combobox.Trigger>
  </div>
  <Combobox.Portal>
    <Combobox.Content
      sideOffset={6}
      collisionPadding={8}
      class={cn(overlayClass, "max-h-72 w-(--bits-combobox-anchor-width) min-w-40 overflow-y-auto p-1.5")}
    >
      {#each filtered as item (item.value)}
        <Combobox.Item value={item.value} label={item.label} disabled={item.disabled} class={itemClass}>
          {#snippet children({ selected })}
            <div class="flex min-w-0 flex-1 flex-col">
              <span class="truncate">{item.label}</span>
              {#if item.description}<span class="truncate text-xs text-muted">{item.description}</span>{/if}
            </div>
            {#if selected}<Check class="size-4 shrink-0 animate-in text-accent zoom-in-50 fade-in-0" />{/if}
          {/snippet}
        </Combobox.Item>
      {:else}
        <p class="px-2 py-3 text-center text-sm text-muted">{emptyText}</p>
      {/each}
    </Combobox.Content>
  </Combobox.Portal>
</Combobox.Root>
