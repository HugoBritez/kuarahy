<script lang="ts">
  import type { HTMLAttributes } from "svelte/elements";
  import { cn } from "../utils.js";

  /**
   * Título. `level` es la etiqueta (h1…h4, para la estructura y los lectores de
   * pantalla) y `size` el tamaño visual; por defecto cada nivel tiene el suyo.
   */
  type Size = "display" | "title" | "heading" | "subheading";
  type Props = HTMLAttributes<HTMLHeadingElement> & {
    level?: 1 | 2 | 3 | 4;
    size?: Size;
    truncate?: boolean;
  };

  let { level = 2, size, truncate = false, class: className, children, ...rest }: Props = $props();

  const byLevel: Record<number, Size> = { 1: "title", 2: "heading", 3: "subheading", 4: "subheading" };
  const sizes: Record<Size, string> = {
    display: "text-display",
    title: "text-title",
    heading: "text-heading",
    subheading: "text-subheading",
  };
</script>

<svelte:element
  this={`h${level}`}
  class={cn("text-foreground text-balance", sizes[size ?? byLevel[level]!], truncate && "truncate", className)}
  {...rest}
>
  {@render children?.()}
</svelte:element>
