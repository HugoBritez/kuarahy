<script lang="ts">
  import type { Snippet } from "svelte";
  import { ArrowLeft } from "@lucide/svelte";
  import Page from "../layout/Page.svelte";
  import PageHeader from "../blocks/PageHeader.svelte";

  /**
   * Ficha de un registro: volver, encabezado, contenido principal y una
   * columna lateral con datos de consulta. En el teléfono la columna baja.
   */
  type Props = {
    title: string;
    eyebrow?: string;
    description?: string;
    back?: { href: string; label: string };
    actions?: Snippet;
    aside?: Snippet;
    children: Snippet;
  };

  let { title, eyebrow, description, back, actions, aside, children }: Props = $props();
</script>

<Page size="lg">
  {#snippet header()}
    <div class="flex flex-col gap-3">
      {#if back}
        <a
          href={back.href}
          class="press inline-flex w-fit items-center gap-1.5 rounded-control text-body text-muted transition-colors hover:text-foreground focus-visible:focus-ring"
        >
          <ArrowLeft class="size-4" />{back.label}
        </a>
      {/if}
      <PageHeader {title} {eyebrow} {description} {actions} />
    </div>
  {/snippet}
  <div class="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
    <div class="flex min-w-0 flex-col gap-6">{@render children()}</div>
    {#if aside}
      <aside class="flex flex-col gap-4 lg:sticky lg:top-20">{@render aside()}</aside>
    {/if}
  </div>
</Page>
