<script lang="ts">
  import type { HTMLAttributes } from "svelte/elements";
  import { cn } from "../utils.js";
  import { align as alignMap, gap as gapMap, justify as justifyMap, type Align, type Justify, type Space } from "./spacing.js";

  /** Apila en columna con un espacio de la escala. Es la base del ritmo vertical. */
  type Props = HTMLAttributes<HTMLElement> & {
    as?: "div" | "section" | "article" | "aside" | "header" | "footer" | "main" | "ul" | "ol" | "form" | "nav";
    gap?: Space;
    align?: Align;
    justify?: Justify;
  };

  let { as = "div", gap = "lg", align, justify, class: className, children, ...rest }: Props = $props();
</script>

<svelte:element
  this={as}
  class={cn("flex min-w-0 flex-col", gapMap[gap], align && alignMap[align], justify && justifyMap[justify], className)}
  {...rest}
>
  {@render children?.()}
</svelte:element>
