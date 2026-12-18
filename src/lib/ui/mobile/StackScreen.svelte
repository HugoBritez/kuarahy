<script lang="ts">
  import type { Snippet } from "svelte";
  import { Dialog } from "bits-ui";
  import AppBar from "./AppBar.svelte";
  import { drag, SHEET_EASE } from "./drag.js";
  import { cn } from "../utils.js";

  /**
   * Pantalla que entra desde la derecha sobre la actual, para cosas grandes en
   * el teléfono (un formulario largo, una ficha). Se vuelve con el botón
   * atrás o deslizando desde el borde izquierdo.
   */
  type Props = {
    open?: boolean;
    title: string;
    backLabel?: string;
    large?: boolean;
    trigger?: Snippet<[{ props: Record<string, unknown> }]>;
    actions?: Snippet;
    footer?: Snippet;
    children?: Snippet;
    class?: string;
    onOpenChange?: (open: boolean) => void;
  };

  let {
    open = $bindable(false),
    title,
    backLabel = "Atrás",
    large = false,
    trigger,
    actions,
    footer,
    children,
    class: className,
    onOpenChange,
  }: Props = $props();

  let screen = $state<HTMLElement | null>(null);
  let offset = $state(0);
  let dragging = $state(false);
  let fromEdge = false;
  const width = $derived(screen?.offsetWidth ?? 400);

  $effect(() => {
    if (open) offset = 0;
  });

  function close() {
    open = false;
    onOpenChange?.(false);
  }
</script>

<Dialog.Root bind:open {onOpenChange}>
  {#if trigger}
    <Dialog.Trigger>
      {#snippet child({ props })}{@render trigger({ props })}{/snippet}
    </Dialog.Trigger>
  {/if}
  <Dialog.Portal>
    <Dialog.Overlay
      class="fixed inset-0 z-50 bg-black/25 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0"
      style="opacity: {1 - offset / width}; transition: {dragging ? 'none' : `opacity 400ms ${SHEET_EASE}`}"
    />
    <Dialog.Content
      bind:ref={screen}
      class={cn(
        "fixed inset-0 z-50 flex flex-col bg-background text-foreground shadow-[-8px_0_24px_rgb(0_0_0/0.08)] outline-none",
        "data-[state=open]:animate-in data-[state=open]:slide-in-from-right data-[state=open]:duration-450 data-[state=open]:ease-[cubic-bezier(0.32,0.72,0,1)]",
        "data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right data-[state=closed]:duration-350 data-[state=closed]:ease-[cubic-bezier(0.32,0.72,0,1)]",
        className,
      )}
      style="translate: {offset}px 0; transition: {dragging ? 'none' : `translate 400ms ${SHEET_EASE}`}"
    >
      <div
        role="presentation"
        class="flex min-h-0 flex-1 touch-pan-y flex-col"
        onpointerdown={(e) => (fromEdge = e.clientX - (screen?.getBoundingClientRect().left ?? 0) < 28)}
        use:drag={{
          axis: "x",
          canStart: (_e, d) => fromEdge && d > 0,
          onMove: (d) => {
            dragging = true;
            offset = Math.max(0, d);
          },
          onEnd: (d, v) => {
            dragging = false;
            if (d > width * 0.35 || v > 0.5) close();
            else offset = 0;
          },
        }}
      >
        <Dialog.Title class="sr-only">{title}</Dialog.Title>
        <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <AppBar {title} {large} {actions} back={{ label: backLabel, onclick: close }} />
          <div class="px-4 pb-6">{@render children?.()}</div>
        </div>
        {#if footer}
          <div
            class="flex shrink-0 gap-2 border-t border-border bg-background/90 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md [&>*]:flex-1"
          >
            {@render footer()}
          </div>
        {/if}
      </div>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>
