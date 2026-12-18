<script lang="ts">
  import type { Snippet } from "svelte";
  import type { HTMLAttributes } from "svelte/elements";
  import Heading from "./Heading.svelte";
  import Text from "./Text.svelte";
  import { cn } from "../utils.js";
  import { gap as gapMap, type Space } from "./spacing.js";

  /** Bloque con título, descripción y acciones arriba, y su contenido abajo. */
  type Props = Omit<HTMLAttributes<HTMLElement>, "title"> & {
    title?: string;
    description?: string;
    actions?: Snippet;
    /** Nivel del título; 2 dentro de una página, 3 dentro de otra sección. */
    level?: 2 | 3;
    gap?: Space;
  };

  let { title, description, actions, level = 2, gap = "lg", class: className, children, ...rest }: Props = $props();
</script>

<section class={cn("flex min-w-0 flex-col", gapMap[gap], className)} {...rest}>
  {#if title || description || actions}
    <div class="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
      <div class="flex min-w-0 flex-col gap-0.5">
        {#if title}<Heading {level}>{title}</Heading>{/if}
        {#if description}<Text tone="muted" class="max-w-prose">{description}</Text>{/if}
      </div>
      {#if actions}<div class="flex shrink-0 flex-wrap items-center gap-2">{@render actions()}</div>{/if}
    </div>
  {/if}
  {@render children?.()}
</section>
