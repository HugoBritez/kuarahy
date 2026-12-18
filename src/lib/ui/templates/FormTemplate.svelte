<script lang="ts">
  import type { Snippet } from "svelte";
  import type { HTMLFormAttributes } from "svelte/elements";
  import Page from "../layout/Page.svelte";

  /**
   * Formulario largo: secciones (FormSection) separadas por una línea y la
   * barra de acciones fija abajo, siempre a mano aunque el formulario sea largo.
   */
  type Props = {
    title: string;
    description?: string;
    onsubmit?: HTMLFormAttributes["onsubmit"];
    footer: Snippet;
    children: Snippet;
  };

  let { title, description, onsubmit, footer, children }: Props = $props();
</script>

<Page {title} {description} size="md" class="pb-0 sm:pb-0">
  <form {onsubmit} novalidate class="flex flex-col">
    <div class="flex flex-col gap-8 [&>*+*]:border-t [&>*+*]:border-border [&>*+*]:pt-8">
      {@render children()}
    </div>
    <div
      class="sticky bottom-0 z-10 -mx-4 mt-8 flex justify-end gap-2 border-t border-border bg-background/85 px-4 py-3 backdrop-blur-md sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8"
    >
      {@render footer()}
    </div>
  </form>
</Page>
