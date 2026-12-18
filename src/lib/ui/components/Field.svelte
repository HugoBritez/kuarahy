<script lang="ts">
  import type { Snippet } from "svelte";
  import { Info } from "@lucide/svelte";
  import { cn } from "../utils.js";
  import Label from "./Label.svelte";
  import Tooltip from "./Tooltip.svelte";

  /**
   * Etiqueta + control + ayuda/error. El control va como children y recibe
   * el id y si es inválido: {#snippet children({ id, invalid })}. `info`
   * agrega un ícono con tooltip al lado de la etiqueta.
   */
  const uid = $props.id();

  let {
    label,
    labelEnd,
    description,
    error,
    info,
    required = false,
    id = uid,
    class: className,
    children,
  }: {
    label?: string;
    /** Acción o ayuda breve alineada a la derecha de la etiqueta. */
    labelEnd?: Snippet;
    description?: string;
    error?: string | null;
    info?: string;
    required?: boolean;
    id?: string;
    class?: string;
    children: Snippet<[{ id: string; invalid: boolean }]>;
  } = $props();
</script>

<div class={cn("flex flex-col gap-1.5", className)}>
  {#if label || labelEnd}
    <div class="flex items-center justify-between gap-2">
      <div class="flex items-center gap-1">
        {#if label}<Label for={id} {required}>{label}</Label>{/if}
        {#if info}
          <Tooltip content={info}>
            {#snippet children({ props })}
              <button {...props} type="button" class="inline-flex text-muted/60 outline-none hover:text-muted focus-visible:text-muted" aria-label={info}>
                <Info class="size-4 fill-current stroke-surface" />
              </button>
            {/snippet}
          </Tooltip>
        {/if}
      </div>
      {#if labelEnd}{@render labelEnd()}{/if}
    </div>
  {/if}
  {@render children({ id, invalid: !!error })}
  {#if error}
    <p class="animate-enter text-sm text-danger [--enter-distance:-4px]" role="alert">{error}</p>
  {:else if description}
    <p class="text-sm text-muted">{description}</p>
  {/if}
</div>
