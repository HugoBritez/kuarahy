<script lang="ts">
  import type { Snippet } from "svelte";
  import { Dialog } from "bits-ui";
  import { X } from "@lucide/svelte";
  import { MediaQuery } from "svelte/reactivity";
  import BottomSheet from "../mobile/BottomSheet.svelte";
  import { cn } from "../utils.js";

  /**
   * Modal. En el teléfono y la tablet (debajo de lg) se vuelve un BottomSheet
   * que se cierra arrastrando; en escritorio va centrado.
   */
  type Props = {
    open?: boolean;
    title?: string;
    description?: string;
    size?: "xs" | "sm" | "md" | "lg" | "xl";
    /** Botón que abre el modal: recibe los props a esparcir. */
    trigger?: Snippet<[{ props: Record<string, unknown> }]>;
    footer?: Snippet;
    children?: Snippet;
    closeButton?: boolean;
    class?: string;
    onOpenChange?: (open: boolean) => void;
  };

  let {
    open = $bindable(false),
    title,
    description,
    size = "md",
    trigger,
    footer,
    children,
    closeButton = true,
    class: className,
    onOpenChange,
  }: Props = $props();

  const phone = new MediaQuery("(max-width: 1023px)", false);

  const widths = { xs: "lg:max-w-xs", sm: "lg:max-w-sm", md: "lg:max-w-md", lg: "lg:max-w-lg", xl: "lg:max-w-2xl" };
</script>

{#if phone.current}
  <BottomSheet bind:open {title} {description} {trigger} {footer} {children} class={className} {onOpenChange} />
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
        "fixed z-50 flex flex-col gap-4 bg-overlay text-foreground shadow-overlay outline-none",
        "inset-x-0 bottom-0 max-h-[calc(100dvh-1.5rem)] rounded-t-sheet px-4 pt-5 pb-[max(1rem,env(safe-area-inset-bottom))]",
        "data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom data-[state=open]:duration-300 data-[state=open]:ease-[cubic-bezier(0.32,0.72,0,1)]",
        "data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom data-[state=closed]:duration-200",
        "lg:inset-auto lg:top-1/2 lg:left-1/2 lg:max-h-[calc(100dvh-5rem)] lg:w-full lg:-translate-x-1/2 lg:-translate-y-1/2 lg:rounded-panel lg:p-6",
        "lg:data-[state=open]:slide-in-from-bottom-2 lg:data-[state=open]:zoom-in-95 lg:data-[state=open]:fade-in-0 lg:data-[state=open]:blur-in lg:data-[state=open]:duration-300 lg:data-[state=open]:ease-(--ease-out-expo)",
        "lg:data-[state=closed]:slide-out-to-bottom-0 lg:data-[state=closed]:zoom-out-95 lg:data-[state=closed]:fade-out-0 lg:data-[state=closed]:duration-150",
        widths[size],
        className,
      )}
    >
      {#if title || description}
        <div class="flex flex-col gap-1 pe-8">
          {#if title}<Dialog.Title class="text-base font-medium">{title}</Dialog.Title>{/if}
          {#if description}<Dialog.Description class="text-sm text-muted">{description}</Dialog.Description>{/if}
        </div>
      {/if}
      {#if children}<div class="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">{@render children()}</div>{/if}
      {#if footer}
        <div class="flex flex-col-reverse gap-2 lg:flex-row lg:justify-end [&>*]:w-full lg:[&>*]:w-fit">
          {@render footer()}
        </div>
      {/if}
      {#if closeButton}
        <Dialog.Close
          class="press absolute top-4 right-4 inline-flex size-8 cursor-pointer items-center justify-center rounded-control text-muted outline-none hover:bg-default focus-visible:focus-ring lg:top-5 lg:right-5"
          aria-label="Cerrar"
        >
          <X class="size-4" />
        </Dialog.Close>
      {/if}
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>
{/if}
