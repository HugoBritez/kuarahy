<script lang="ts">
  import type { Snippet } from "svelte";
  import type { HTMLInputAttributes } from "svelte/elements";
  import { cn, fieldClass, fieldIconClass } from "../utils.js";

  /** Campo de texto relleno. `start` y `end` son íconos o adornos a los costados. */
  type Props = Omit<HTMLInputAttributes, "value"> & {
    value?: string | number | null;
    invalid?: boolean;
    start?: Snippet;
    end?: Snippet;
    wrapperClass?: string;
    ref?: HTMLInputElement | null;
  };

  let {
    value = $bindable(),
    invalid = false,
    start,
    end,
    wrapperClass,
    class: className,
    ref = $bindable(null),
    ...rest
  }: Props = $props();
</script>

<div class={cn("group relative w-full", wrapperClass)}>
  {#if start}
    <span class={cn("absolute inset-y-0 start-3 flex items-center", fieldIconClass)}>{@render start()}</span>
  {/if}
  <input
    bind:this={ref}
    bind:value
    class={cn(fieldClass, start && "ps-10", end && "pe-10", className)}
    aria-invalid={invalid || undefined}
    {...rest}
  />
  {#if end}
    <span class={cn("absolute inset-y-0 end-3 flex items-center", fieldIconClass)}>{@render end()}</span>
  {/if}
</div>
