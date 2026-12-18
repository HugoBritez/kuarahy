<script lang="ts">
  import type { Component } from "svelte";
  import { cn } from "../utils.js";

  export type TabBarItem = {
    value: string;
    label: string;
    icon: Component<{ class?: string }>;
    /** Si tiene href navega; si no, solo cambia `value`. */
    href?: string;
    badge?: number | string;
  };

  export type TabBarAction = {
    value?: string;
    label: string;
    icon: Component<{ class?: string }>;
    href?: string;
    onclick?: () => void;
  };

  /**
   * Dock de navegación inferior estilo BoardUI para móvil. Flota como cápsula
   * maquinada con borde blanco interno, pastilla elevada para la pestaña activa
   * y tecla central integrada de marca para la acción principal (ej. Vender).
   */
  type Props = {
    items: TabBarItem[];
    value?: string;
    action?: TabBarAction;
    /** Oculta el dock automáticamente cuando se abre el teclado al editar un campo táctil. */
    hideOnKeyboard?: boolean;
    class?: string;
    onValueChange?: (value: string) => void;
  };

  let {
    items,
    value = $bindable(""),
    action,
    hideOnKeyboard = true,
    class: className,
    onValueChange,
  }: Props = $props();

  let keyboardOpen = $state(false);

  $effect(() => {
    if (!hideOnKeyboard || typeof window === "undefined") return;
    const isEditable = (el: EventTarget | null) =>
      el instanceof HTMLElement &&
      (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable) &&
      !(el instanceof HTMLInputElement && ["checkbox", "radio", "button", "submit", "range"].includes(el.type));

    const onFocusIn = (e: FocusEvent) => {
      if (window.matchMedia("(pointer: coarse)").matches && isEditable(e.target)) {
        keyboardOpen = true;
      }
    };
    // Diferido: el navegador dispara focusout al sacar del DOM un campo con foco,
    // en medio de una actualización de Svelte, donde no se puede escribir estado.
    const onFocusOut = () => {
      queueMicrotask(() => {
        if (keyboardOpen) keyboardOpen = false;
      });
    };

    window.addEventListener("focusin", onFocusIn);
    window.addEventListener("focusout", onFocusOut);
    return () => {
      window.removeEventListener("focusin", onFocusIn);
      window.removeEventListener("focusout", onFocusOut);
    };
  });

  const half = $derived(Math.ceil(items.length / 2));
  const left = $derived(action ? items.slice(0, half) : items);
  const right = $derived(action ? items.slice(half) : []);
  const actionActive = $derived(Boolean(action?.value && action.value === value));

  function select(item: TabBarItem) {
    value = item.value;
    onValueChange?.(item.value);
  }

  function selectAction() {
    if (action?.value) {
      value = action.value;
      onValueChange?.(action.value);
    }
    action?.onclick?.();
  }
</script>

{#snippet tabInner(item: TabBarItem, active: boolean)}
  <span class="relative flex items-center justify-center">
    <item.icon
      class={cn(
        "size-[22px] transition-transform duration-250 ease-(--ease-out-expo)",
        active ? "scale-105 [stroke-width:2.2]" : "[stroke-width:1.8]",
      )}
    />
    {#if item.badge !== undefined}
      <span
        class="absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] leading-none font-semibold text-danger-foreground ring-2 ring-surface-secondary tabular-nums"
      >
        {item.badge}
      </span>
    {/if}
  </span>
  <span class={cn("max-w-full truncate px-1 text-[11px] leading-none", active ? "font-semibold" : "font-medium")}>
    {item.label}
  </span>
{/snippet}

{#snippet tab(item: TabBarItem)}
  {@const active = item.value === value}
  {@const classes = cn(
    "press relative flex h-15 min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[18px] outline-none select-none transition-colors duration-200 focus-visible:focus-ring",
    active ? "text-accent" : "text-muted hover:text-foreground",
  )}
  {#if item.href}
    <a href={item.href} aria-current={active ? "page" : undefined} onclick={() => select(item)} class={classes}>
      {@render tabInner(item, active)}
    </a>
  {:else}
    <button type="button" aria-current={active ? "page" : undefined} onclick={() => select(item)} class={classes}>
      {@render tabInner(item, active)}
    </button>
  {/if}
{/snippet}

{#snippet actionInner(act: TabBarAction)}
  {#key act.label}
    <act.icon class="animate-enter size-6 [stroke-width:2.2]" />
  {/key}
{/snippet}

<nav
  aria-label="Navegación principal"
  class={cn(
    "pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pt-5 pb-[max(0.625rem,env(safe-area-inset-bottom))] transition-[transform,opacity] duration-250 ease-(--ease-out-expo)",
    keyboardOpen && "translate-y-full opacity-0",
    className,
  )}
>
  <!-- Velo suave inferior para que las listas se fundan debajo de la cápsula -->
  <div
    aria-hidden="true"
    class="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-full bg-gradient-to-t from-background via-background/85 to-transparent"
  ></div>

  <div
    class="pointer-events-auto mx-auto flex max-w-md items-center gap-0.5 rounded-[26px] border border-white bg-surface-secondary/92 px-2 py-1 shadow-sidebar backdrop-blur-xl dark:border-white/10 dark:bg-surface/92"
  >
    {#each left as item (item.value)}{@render tab(item)}{/each}

    {#if action}
      {@const actionClasses = cn(
        "press relative mx-1 -mt-7 flex size-15 shrink-0 cursor-pointer items-center justify-center rounded-[22px] bg-accent text-accent-foreground ring-[5px] ring-background shadow-[inset_0_1px_0_rgb(255_255_255/0.25),0_10px_22px_-6px_color-mix(in_oklab,var(--accent)_60%,transparent)] outline-none select-none transition-[background-color,box-shadow,transform] hover:bg-accent-hover focus-visible:focus-ring",
      )}
      {#if action.href}
        <a
          href={action.href}
          aria-label={action.label}
          title={action.label}
          aria-current={actionActive ? "page" : undefined}
          onclick={selectAction}
          class={actionClasses}
        >
          {@render actionInner(action)}
        </a>
      {:else}
        <button
          type="button"
          aria-label={action.label}
          title={action.label}
          aria-current={actionActive ? "page" : undefined}
          onclick={selectAction}
          class={actionClasses}
        >
          {@render actionInner(action)}
        </button>
      {/if}
    {/if}

    {#each right as item (item.value)}{@render tab(item)}{/each}
  </div>
</nav>
