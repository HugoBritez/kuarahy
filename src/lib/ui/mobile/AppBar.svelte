<script lang="ts">
  import type { Snippet } from "svelte";
  import { ChevronLeft } from "@lucide/svelte";
  import { cn } from "../utils.js";

  /**
   * Barra de arriba para el teléfono: atrás, título y acciones. Con `large` el
   * título va grande debajo y, al hacer scroll, se achica a la barra.
   * Respeta el notch (safe area).
   */
  type Props = {
    title: string;
    large?: boolean;
    back?: { label?: string; href?: string; onclick?: () => void };
    actions?: Snippet;
    /** Contenido bajo el título grande (búsqueda, filtros). */
    below?: Snippet;
    class?: string;
  };

  let { title, large = false, back, actions, below, class: className }: Props = $props();

  let bigTitle = $state<HTMLElement | null>(null);
  let collapsed = $state(false);

  function scrollParent(node: HTMLElement): HTMLElement | null {
    for (let n = node.parentElement; n; n = n.parentElement) {
      const o = getComputedStyle(n).overflowY;
      if (o === "auto" || o === "scroll") return n;
    }
    return null;
  }

  $effect(() => {
    if (!large || !bigTitle) {
      collapsed = false;
      return;
    }
    const observer = new IntersectionObserver(([entry]) => (collapsed = !entry!.isIntersecting), {
      root: scrollParent(bigTitle),
      // La barra tapa los primeros ~56px.
      rootMargin: "-56px 0px 0px 0px",
      threshold: 0,
    });
    observer.observe(bigTitle);
    return () => observer.disconnect();
  });

  const showSmallTitle = $derived(!large || collapsed);
  const iconButton =
    "press inline-flex h-10 min-w-10 items-center justify-center gap-0.5 rounded-full text-accent transition-colors hover:bg-default-soft [&_svg]:size-6";
</script>

<header
  class={cn(
    "sticky top-0 z-30 pt-[env(safe-area-inset-top)] transition-[background-color,border-color,backdrop-filter] duration-200",
    showSmallTitle ? "border-b border-border bg-background/85 backdrop-blur-md" : "border-b border-transparent bg-background",
    className,
  )}
>
  <div class="relative flex h-14 items-center gap-1 px-2">
    <div class="flex min-w-10 flex-1 items-center">
      {#if back}
        {#if back.href}
          <a href={back.href} class={cn(iconButton, back.label && "pe-2")} aria-label={back.label ?? "Atrás"}>
            <ChevronLeft />{#if back.label}<span class="text-body font-medium">{back.label}</span>{/if}
          </a>
        {:else}
          <button type="button" onclick={back.onclick} class={cn(iconButton, back.label && "pe-2")} aria-label={back.label ?? "Atrás"}>
            <ChevronLeft />{#if back.label}<span class="text-body font-medium">{back.label}</span>{/if}
          </button>
        {/if}
      {/if}
    </div>
    <span
      class={cn(
        "pointer-events-none absolute inset-x-24 truncate text-center text-subheading font-semibold transition-all duration-200",
        showSmallTitle ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0",
      )}
      aria-hidden={large ? "true" : undefined}
    >
      {title}
    </span>
    <div class="flex flex-1 items-center justify-end gap-1 [&_button]:text-accent">{@render actions?.()}</div>
  </div>
</header>
{#if large}
  <div class="flex flex-col gap-3 px-4 pt-1 pb-3">
    <h1 bind:this={bigTitle} class="text-title">{title}</h1>
    {@render below?.()}
  </div>
{/if}
