<script lang="ts">
  import type { HTMLAttributes } from "svelte/elements";
  import { cn } from "../utils.js";

  type Color = "default" | "accent" | "success" | "warning" | "danger";
  type Props = HTMLAttributes<HTMLSpanElement> & {
    color?: Color;
    /** soft: fondo suave del color. primary: fondo lleno. secondary: gris con texto de color. */
    variant?: "soft" | "primary" | "secondary";
    size?: "sm" | "md" | "lg";
  };

  let { color = "default", variant = "soft", size = "md", class: className, children, ...rest }: Props = $props();

  const styles: Record<string, Record<Color, string>> = {
    soft: {
      default: "bg-default-soft text-default-foreground",
      accent: "bg-accent-soft text-accent-soft-foreground",
      success: "bg-success-soft text-success-soft-foreground",
      warning: "bg-warning-soft text-warning-soft-foreground",
      danger: "bg-danger-soft text-danger-soft-foreground",
    },
    primary: {
      default: "bg-default text-default-foreground",
      accent: "bg-accent text-accent-foreground",
      success: "bg-success text-success-foreground",
      warning: "bg-warning text-warning-foreground",
      danger: "bg-danger text-danger-foreground",
    },
    secondary: {
      default: "bg-default text-default-foreground",
      accent: "bg-default text-accent-soft-foreground",
      success: "bg-default text-success-soft-foreground",
      warning: "bg-default text-warning-soft-foreground",
      danger: "bg-default text-danger-soft-foreground",
    },
  };
  const sizes = { sm: "px-1.5 py-0 text-xs", md: "px-2 py-0.5 text-xs", lg: "px-3 py-1 text-sm" };
</script>

<span
  class={cn(
    "inline-flex w-fit shrink-0 items-center gap-1 rounded-md leading-5 font-medium [&_svg]:size-3.5",
    styles[variant][color],
    sizes[size],
    className,
  )}
  {...rest}
>
  {@render children?.()}
</span>
