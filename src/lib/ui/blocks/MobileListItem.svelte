<script lang="ts">
  import type { Snippet } from "svelte";

  type Props = {
    title: string;
    /** Línea chica debajo del título: fecha, documento, SKU. */
    subtitle?: string;
    meta?: string;
    /** Arriba a la derecha: el monto o la cantidad. */
    value?: string;
    /** Debajo del valor: estado, saldo. */
    badge?: Snippet;
    href?: string;
    onclick?: () => void;
  };

  let { title, subtitle, meta, value, badge, href, onclick }: Props = $props();
  const rowClass =
    "flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left outline-none transition-colors duration-100 active:bg-default/60 focus-visible:bg-default/60";
</script>

{#snippet content()}
  <div class="min-w-0 flex-1">
    <div class="truncate font-medium text-foreground">{title}</div>
    {#if subtitle}<div class="mt-0.5 truncate text-xs text-muted">{subtitle}</div>{/if}
    {#if meta}<div class="mt-0.5 truncate text-xs text-muted">{meta}</div>{/if}
  </div>
  {#if value || badge}
    <div class="flex shrink-0 flex-col items-end gap-1 text-right">
      {#if value}<div class="text-sm font-semibold whitespace-nowrap text-foreground tabular-nums">{value}</div>{/if}
      {@render badge?.()}
    </div>
  {/if}
{/snippet}

<li>
  {#if href}
    <a {href} class={rowClass}>{@render content()}</a>
  {:else if onclick}
    <button type="button" {onclick} class={rowClass}>{@render content()}</button>
  {:else}
    <div class={rowClass}>{@render content()}</div>
  {/if}
</li>
