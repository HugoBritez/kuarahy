<script lang="ts">
  import type { Snippet } from "svelte";
  import Page from "../layout/Page.svelte";

  /**
   * Pantalla de listado: encabezado con acciones, un resumen opcional
   * (StatCard en una Grid) y la lista (ListShell + DataTable/MobileList).
   */
  type Props = {
    title: string;
    description?: string;
    actions?: Snippet;
    summary?: Snippet;
    children: Snippet;
  };

  let { title, description, actions, summary, children }: Props = $props();
</script>

<Page {title} {description} {actions} size="lg">
  {#if summary}{@render summary()}{/if}
  {@render children()}
</Page>
