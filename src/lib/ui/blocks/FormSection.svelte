<script lang="ts">
  import type { Snippet } from "svelte";
  import Heading from "../layout/Heading.svelte";
  import Text from "../layout/Text.svelte";
  import { cn } from "../utils.js";

  /**
   * Grupo de campos de un formulario largo. En escritorio el título y la
   * explicación van a la izquierda y los campos a la derecha; en el teléfono,
   * uno arriba del otro. Así se lee de un vistazo qué pide cada parte.
   */
  type Props = { title: string; description?: string; class?: string; children: Snippet };

  let { title, description, class: className, children }: Props = $props();
</script>

<section class={cn("grid gap-x-8 gap-y-4 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]", className)}>
  <div class="flex flex-col gap-1">
    <Heading level={2} size="subheading">{title}</Heading>
    {#if description}<Text tone="muted" class="max-w-xs">{description}</Text>{/if}
  </div>
  <div class="flex min-w-0 flex-col gap-4">{@render children()}</div>
</section>
