<script lang="ts">
  import type { HTMLAttributes } from "svelte/elements";
  import { cn } from "../utils.js";

  /**
   * Texto común. body para lo normal, caption para ayudas y metadatos,
   * overline para rótulos en mayúsculas. `tone` cambia solo el color.
   */
  type Props = HTMLAttributes<HTMLElement> & {
    as?: "p" | "span" | "div" | "label" | "dt" | "dd" | "strong";
    size?: "body" | "caption" | "overline";
    tone?: "default" | "muted" | "accent" | "success" | "warning" | "danger";
    weight?: "regular" | "medium" | "semibold";
    /** Números alineados en columnas (montos, cantidades). */
    tabular?: boolean;
    truncate?: boolean;
    /** Corta en N líneas con "…". */
    lines?: 1 | 2 | 3;
  };

  let {
    as = "p",
    size = "body",
    tone = "default",
    weight,
    tabular = false,
    truncate = false,
    lines,
    class: className,
    children,
    ...rest
  }: Props = $props();

  const sizes = { body: "text-body", caption: "text-caption", overline: "text-overline uppercase" };
  const tones = {
    default: "text-foreground",
    muted: "text-muted",
    accent: "text-accent",
    success: "text-success",
    warning: "text-warning",
    danger: "text-danger",
  };
  const weights = { regular: "font-normal", medium: "font-medium", semibold: "font-semibold" };
  const clamp = { 1: "line-clamp-1", 2: "line-clamp-2", 3: "line-clamp-3" };
</script>

<svelte:element
  this={as}
  class={cn(
    sizes[size],
    tones[size === "overline" && tone === "default" ? "muted" : tone],
    weight && weights[weight],
    tabular && "tabular-nums",
    truncate && "truncate",
    lines && clamp[lines],
    className,
  )}
  {...rest}
>
  {@render children?.()}
</svelte:element>
