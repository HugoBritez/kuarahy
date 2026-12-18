<script lang="ts">
  import type { Snippet } from "svelte";
  import { Dialog } from "bits-ui";
  import { X } from "@lucide/svelte";
  import { MediaQuery } from "svelte/reactivity";
  import StackScreen from "../mobile/StackScreen.svelte";
  import { cn } from "../utils.js";

  /**
   * Panel lateral flotante para ver o editar un registro (como EntityDrawer):
   * separado de los bordes, esquinas grandes y acciones abajo a la derecha.
   * Adentro van bien los bloques grises (Tile, DetailSection).
   * En el teléfono se vuelve una StackScreen: pantalla completa que entra
   * desde el costado, con atrás y deslizar para volver.
   */
  type Props = {
    open?: boolean;
    title?: string;
    description?: string;
    side?: "right" | "left";
    trigger?: Snippet<[{ props: Record<string, unknown> }]>;
    footer?: Snippet;
    children?: Snippet;
    class?: string;
    onOpenChange?: (open: boolean) => void;
  };

  let {
    open = $bindable(false),
    title,
    description,
    side = "right",
    trigger,
    footer,
    children,
    class: className,
    onOpenChange,
  }: Props = $props();

  const phone = new MediaQuery("(max-width: 767px)", false);
</script>

{#if phone.current}
  <StackScreen bind:open title={title ?? ""} {trigger} {footer} {children} class={className} {onOpenChange} />
{:else}
<Dialog.Root bind:open {onOpenChange}>
  {#if trigger}
    <Dialog.Trigger>
      {#snippet child({ props })}{@render trigger({ props })}{/snippet}
    </Dialog.Trigger>
  {/if}
  <Dialog.Portal>
    <Dialog.Overlay
      class="fixed inset-0 z-50 bg-backdrop backdrop-blur-[2px] data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0"
    />
    <Dialog.Content
      class={cn(
        "fixed inset-y-2 z-50 flex w-[calc(100%-1rem)] max-w-[26rem] flex-col rounded-sheet bg-overlay text-foreground shadow-overlay outline-none",
        "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:duration-400 data-[state=open]:ease-(--ease-out-expo)",
        "data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:duration-200 data-[state=closed]:ease-in",
        side === "right"
          ? "right-2 data-[state=closed]:slide-out-to-right-[calc(100%+1rem)] data-[state=open]:slide-in-from-right-[calc(100%+1rem)]"
          : "left-2 data-[state=closed]:slide-out-to-left-[calc(100%+1rem)] data-[state=open]:slide-in-from-left-[calc(100%+1rem)]",
        className,
      )}
    >
      <div class="flex items-start gap-3 px-6 pt-6 pb-4">
        <div class="flex min-w-0 flex-1 flex-col gap-0.5">
          {#if title}<Dialog.Title class="text-base font-medium">{title}</Dialog.Title>{/if}
          {#if description}<Dialog.Description class="text-sm text-muted">{description}</Dialog.Description>{/if}
        </div>
        <Dialog.Close
          class="press -me-1.5 -mt-1 inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-default text-foreground/70 outline-none hover:bg-default-hover hover:text-foreground focus-visible:focus-ring"
          aria-label="Cerrar"
        >
          <X class="size-4" strokeWidth={2.25} />
        </Dialog.Close>
      </div>
      <div class="min-h-0 flex-1 overflow-y-auto px-6 pb-4">{@render children?.()}</div>
      {#if footer}
        <div class="flex justify-end gap-2 px-6 pt-2 pb-6">
          {@render footer()}
        </div>
      {/if}
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>
{/if}
