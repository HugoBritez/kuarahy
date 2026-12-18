<script lang="ts">
  import type { HTMLAttributes } from "svelte/elements";
  import { cn } from "../utils.js";

  /** Bloque gris suave para agrupar datos dentro de un panel blanco (Drawer, Dialog, Card). */
  let { class: className, children, ...rest }: HTMLAttributes<HTMLDivElement> = $props();
</script>

<div class={cn("rounded-tile bg-surface-secondary px-4 py-3", className)} {...rest}>
  {@render children?.()}
</div>
