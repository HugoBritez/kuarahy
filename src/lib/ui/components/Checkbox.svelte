<script lang="ts">
  import type { Snippet } from "svelte";
  import { Checkbox } from "bits-ui";
  import { cn } from "../utils.js";

  type Props = Omit<Checkbox.RootProps, "children" | "child"> & {
    label?: string;
    description?: string;
    error?: string | null;
    invalid?: boolean;
    /** Etiqueta rica (ej. texto con enlaces legales). */
    children?: Snippet;
  };

  const uid = $props.id();
  let {
    checked = $bindable(false),
    indeterminate = $bindable(false),
    label,
    description,
    error,
    invalid = false,
    children: labelSlot,
    id = uid,
    class: className,
    ...rest
  }: Props = $props();

  const isInvalid = $derived(invalid || !!error);
</script>

<div class={cn("flex items-start gap-3", className)}>
  <Checkbox.Root
    {id}
    bind:checked
    bind:indeterminate
    aria-invalid={isInvalid || undefined}
    class="press peer mt-0.5 inline-flex size-4.5 shrink-0 cursor-pointer items-center justify-center rounded-[5px] border border-field-border bg-control shadow-field outline-none transition-colors focus-visible:focus-ring disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-danger aria-invalid:bg-danger-soft data-[state=checked]:border-accent data-[state=checked]:bg-accent data-[state=indeterminate]:border-accent data-[state=indeterminate]:bg-accent"
    {...rest}
  >
    {#snippet children({ checked, indeterminate })}
      {#if indeterminate}
        <svg viewBox="0 0 12 12" class="size-3 text-accent-foreground" fill="none" aria-hidden="true">
          <path d="M3 6h6" stroke="currentColor" stroke-width="2" stroke-linecap="round" pathLength="1" stroke-dasharray="1" class="animate-check-draw" />
        </svg>
      {:else if checked}
        <svg viewBox="0 0 12 12" class="size-3 text-accent-foreground" fill="none" aria-hidden="true">
          <path d="M2.5 6.2 5 8.6l4.5-5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1" class="animate-check-draw" />
        </svg>
      {/if}
    {/snippet}
  </Checkbox.Root>
  {#if label || labelSlot || description || error}
    <div class="flex min-w-0 flex-1 flex-col gap-0.5 peer-disabled:opacity-50">
      {#if labelSlot}
        <label for={id} class="cursor-pointer text-sm leading-5 text-foreground select-none">
          {@render labelSlot()}
        </label>
      {:else if label}
        <label for={id} class="cursor-pointer text-sm leading-5 font-medium text-foreground select-none">{label}</label>
      {/if}
      {#if error}
        <p class="animate-enter text-xs text-danger [--enter-distance:-4px]" role="alert">{error}</p>
      {:else if description}
        <p class="text-xs text-muted">{description}</p>
      {/if}
    </div>
  {/if}
</div>
