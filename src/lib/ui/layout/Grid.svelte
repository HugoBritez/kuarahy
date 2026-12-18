<script lang="ts">
  import type { HTMLAttributes } from "svelte/elements";
  import { cn } from "../utils.js";
  import { gap as gapMap, type Space } from "./spacing.js";

  /**
   * Grilla adaptable. Con `cols` va 1 columna en el teléfono, 2 en tablet y
   * `cols` en escritorio. Con `min` (ej. "16rem") entran tantas como quepan.
   */
  type Props = HTMLAttributes<HTMLDivElement> & {
    cols?: 1 | 2 | 3 | 4;
    min?: string;
    gap?: Space;
  };

  let { cols = 2, min, gap = "lg", class: className, children, ...rest }: Props = $props();

  const columns = {
    1: "grid-cols-1",
    2: "grid-cols-1 sm:grid-cols-2",
    3: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
    4: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4",
  };
</script>

<div
  class={cn("grid min-w-0", !min && columns[cols], gapMap[gap], className)}
  style:grid-template-columns={min ? `repeat(auto-fill, minmax(min(100%, ${min}), 1fr))` : undefined}
  {...rest}
>
  {@render children?.()}
</div>
