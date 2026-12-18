<script lang="ts">
  import type { HTMLAttributes } from "svelte/elements";
  import { cn } from "../utils.js";

  /**
   * Ancho máximo centrado con márgenes laterales que crecen con la pantalla.
   * sm: lectura y formularios (~65 caracteres por línea) · md: fichas ·
   * lg: pantallas de gestión · xl: tableros anchos.
   */
  type Props = HTMLAttributes<HTMLDivElement> & { size?: "sm" | "md" | "lg" | "xl" | "full"; padded?: boolean };

  let { size = "lg", padded = true, class: className, children, ...rest }: Props = $props();

  const sizes = { sm: "max-w-2xl", md: "max-w-4xl", lg: "max-w-6xl", xl: "max-w-7xl", full: "max-w-none" };
</script>

<div class={cn("mx-auto w-full", sizes[size], padded && "px-4 sm:px-6 lg:px-8", className)} {...rest}>
  {@render children?.()}
</div>
