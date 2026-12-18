<script lang="ts">
  import type { Snippet } from "svelte";
  import type { HTMLAttributes } from "svelte/elements";
  import { cn } from "../utils.js";

  /**
   * default: tarjeta blanca con borde fino.
   * panel: contenedor gris que agrupa tarjetas internas (Inset). Es el
   * "card-in-card" que da el aspecto más premium a los tableros.
   */
  type Props = HTMLAttributes<HTMLDivElement> & {
    variant?: "default" | "panel" | "transparent";
    title?: string;
    description?: string;
    /** Acciones a la derecha del título. */
    actions?: Snippet;
    footer?: Snippet;
  };

  let { variant = "default", title, description, actions, footer, class: className, children, ...rest }: Props =
    $props();

  const box = {
    default: "gap-3 rounded-panel bg-surface p-4 shadow-surface",
    panel: "gap-2.5 rounded-panel bg-surface-secondary p-2.5",
    transparent: "gap-3",
  };
</script>

<div class={cn("relative flex min-w-0 flex-col", box[variant], className)} {...rest}>
  {#if title || description || actions}
    <div class={cn("flex items-start gap-3", variant === "panel" && "px-1.5 pt-1")}>
      <div class="flex min-w-0 flex-1 flex-col">
        {#if title}<h3 class="text-body font-medium text-foreground">{title}</h3>{/if}
        {#if description}<p class="text-body text-muted">{description}</p>{/if}
      </div>
      {@render actions?.()}
    </div>
  {/if}
  {#if children}<div class="flex flex-1 flex-col gap-2">{@render children()}</div>{/if}
  {#if footer}<div class={cn("flex flex-row items-center gap-2", variant === "panel" && "px-1.5 pb-1")}>{@render footer()}</div>{/if}
</div>
