<script lang="ts">
  import type { HTMLAttributes } from "svelte/elements";
  import { cn } from "../utils.js";

  /** Tarjeta interna, para usar dentro de un Card variant="panel". */
  let { class: className, children, ...rest }: HTMLAttributes<HTMLDivElement> = $props();
</script>

<div class={cn("rounded-field bg-surface-inner p-3 shadow-surface", className)} {...rest}>
  {@render children?.()}
</div>
