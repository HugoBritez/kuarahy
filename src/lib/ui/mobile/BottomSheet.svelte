<script lang="ts">
  import type { Snippet } from "svelte";
  import { Dialog } from "bits-ui";
  import { drag, rubber, SHEET_EASE } from "./drag.js";
  import { cn } from "../utils.js";

  /**
   * Hoja desde abajo para formularios chicos y acciones en el teléfono.
   * Se cierra arrastrándola hacia abajo. Con `snapPoints` (fracciones de la
   * pantalla, ej. [0.5, 0.9]) se puede subir o bajar entre esas alturas;
   * sin ellos toma el alto de su contenido.
   */
  type Props = {
    open?: boolean;
    title?: string;
    description?: string;
    snapPoints?: number[];
    /** Índice del punto de corte con el que abre. */
    snap?: number;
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
    snapPoints,
    snap = $bindable(0),
    trigger,
    footer,
    children,
    class: className,
    onOpenChange,
  }: Props = $props();

  let sheet = $state<HTMLElement | null>(null);
  let body = $state<HTMLElement | null>(null);
  let offset = $state(0);
  let dragging = $state(false);
  let vh = $state(800);

  const points = $derived(snapPoints?.length ? [...snapPoints].sort((a, b) => a - b) : null);
  const top = $derived(points ? points[points.length - 1]! : 1);
  // Desplazamiento base del punto de corte actual (la hoja mide el máximo).
  const base = $derived(points ? (top - points[Math.min(snap, points.length - 1)]!) * vh : 0);
  const y = $derived(Math.max(base + offset, points ? 0 : -Infinity));
  const height = $derived(sheet?.offsetHeight ?? vh);
  const fade = $derived(Math.max(0, Math.min(1, 1 - (y - base) / Math.max(height - base, 1))));

  $effect(() => {
    if (open) {
      vh = window.innerHeight;
      offset = 0;
    }
  });

  function close() {
    open = false;
    onOpenChange?.(false);
  }

  function end(delta: number, velocity: number) {
    dragging = false;
    const h = sheet?.offsetHeight ?? vh;
    // Proyecta un poco hacia donde iba el dedo.
    const landing = base + delta + velocity * 180;
    if (!points) {
      if (landing > h * 0.4 || velocity > 0.6) close();
      else offset = 0;
      return;
    }
    const positions = points.map((p) => (top - p) * vh);
    const lowest = positions[0]!;
    if (landing > lowest + (h - lowest) * 0.4 || (velocity > 0.6 && snap === 0)) {
      close();
      return;
    }
    let best = 0;
    positions.forEach((pos, i) => {
      if (Math.abs(pos - landing) < Math.abs(positions[best]! - landing)) best = i;
    });
    snap = best;
    offset = 0;
  }

  // El cuerpo solo arrastra la hoja si no tiene scroll propio o está arriba de todo.
  function canStart(e: PointerEvent, delta: number) {
    const inBody = body?.contains(e.target as Node);
    if (!inBody) return true;
    const scrollable = body!.scrollHeight > body!.clientHeight;
    if (!scrollable) return true;
    if (body!.scrollTop > 0) return false;
    return delta > 0 || (points !== null && snap < points.length - 1);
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
      class="fixed inset-0 z-50 bg-backdrop data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0"
      style="opacity: {fade}; transition: {dragging ? 'none' : `opacity 400ms ${SHEET_EASE}`}"
    />
    <Dialog.Content
      bind:ref={sheet}
      class={cn(
        "fixed inset-x-0 bottom-0 z-50 mx-auto flex w-full max-w-lg flex-col rounded-t-sheet bg-overlay text-foreground shadow-overlay outline-none",
        "pb-[max(1rem,env(safe-area-inset-bottom))]",
        "data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom data-[state=open]:duration-500 data-[state=open]:ease-[cubic-bezier(0.32,0.72,0,1)]",
        "data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom data-[state=closed]:duration-300 data-[state=closed]:ease-[cubic-bezier(0.32,0.72,0,1)]",
        !points && "max-h-[calc(100dvh-env(safe-area-inset-top)-1rem)]",
        className,
      )}
      style="height: {points ? `${top * 100}dvh` : 'auto'}; translate: 0 {points ? y : y < 0 ? rubber(y) : y}px; transition: {dragging
        ? 'none'
        : `translate 450ms ${SHEET_EASE}`}"
    >
      <div
        class="flex min-h-0 flex-1 flex-col"
        use:drag={{
          axis: "y",
          canStart,
          onMove: (d) => {
            dragging = true;
            offset = d;
          },
          onEnd: end,
        }}
      >
        <div class="flex shrink-0 touch-none flex-col gap-1 px-5 pt-2.5 pb-3">
          <span aria-hidden="true" class="mx-auto mb-2 h-1.5 w-10 rounded-full bg-default"></span>
          {#if title}<Dialog.Title class="text-heading">{title}</Dialog.Title>{/if}
          {#if description}<Dialog.Description class="text-body text-muted">{description}</Dialog.Description>{/if}
        </div>
        {#if children}
          <div
            bind:this={body}
            class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-2"
            style:touch-action={body && body.scrollHeight > body.clientHeight ? "pan-y" : "none"}
          >
            {@render children()}
          </div>
        {/if}
        {#if footer}
          <div class="flex shrink-0 flex-col-reverse gap-2 px-5 pt-3 [&>*]:w-full">{@render footer()}</div>
        {/if}
      </div>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>
