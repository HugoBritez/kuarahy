<script lang="ts">
  import type { HTMLTextareaAttributes } from "svelte/elements";
  import { cn, fieldClass } from "../utils.js";

  type Props = Omit<HTMLTextareaAttributes, "value"> & {
    value?: string | null;
    invalid?: boolean;
    ref?: HTMLTextAreaElement | null;
  };

  let {
    value = $bindable(),
    invalid = false,
    rows = 3,
    class: className,
    ref = $bindable(null),
    ...rest
  }: Props = $props();
</script>

<textarea
  bind:this={ref}
  bind:value
  {rows}
  class={cn(fieldClass, "h-auto min-h-24 resize-y py-2.5 sm:h-auto", className)}
  aria-invalid={invalid || undefined}
  {...rest}
></textarea>
