<script lang="ts">
  import type { Snippet } from "svelte";
  import Container from "./Container.svelte";
  import PageHeader from "../blocks/PageHeader.svelte";
  import { cn } from "../utils.js";

  /**
   * Pantalla completa: contenedor, encabezado y contenido con el espacio
   * entre secciones ya resuelto. Para algo distinto, pasá `header` propio.
   */
  type Props = {
    title?: string;
    description?: string;
    eyebrow?: string;
    actions?: Snippet;
    header?: Snippet;
    size?: "sm" | "md" | "lg" | "xl" | "full";
    class?: string;
    children: Snippet;
  };

  let { title, description, eyebrow, actions, header, size = "lg", class: className, children }: Props = $props();
</script>

<Container {size} class={cn("flex flex-col gap-8 py-6 sm:py-8", className)}>
  {#if header}
    {@render header()}
  {:else if title}
    <PageHeader {title} {description} {eyebrow} {actions} />
  {/if}
  {@render children()}
</Container>
