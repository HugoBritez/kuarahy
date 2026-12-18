<script lang="ts">
  import type { HTMLAttributes } from "svelte/elements";
  import { cn } from "../utils.js";
  import { align as alignMap, gap as gapMap, justify as justifyMap, type Align, type Justify, type Space } from "./spacing.js";

  /** Fila de elementos (botones, chips, metadatos). Por defecto baja de línea si no entra. */
  type Props = HTMLAttributes<HTMLElement> & {
    as?: "div" | "span" | "ul" | "nav" | "header" | "footer";
    gap?: Space;
    align?: Align;
    justify?: Justify;
    wrap?: boolean;
  };

  let {
    as = "div",
    gap = "sm",
    align = "center",
    justify,
    wrap = true,
    class: className,
    children,
    ...rest
  }: Props = $props();
</script>

<svelte:element
  this={as}
  class={cn(
    "flex min-w-0",
    wrap ? "flex-wrap" : "flex-nowrap",
    gapMap[gap],
    alignMap[align],
    justify && justifyMap[justify],
    className,
  )}
  {...rest}
>
  {@render children?.()}
</svelte:element>
