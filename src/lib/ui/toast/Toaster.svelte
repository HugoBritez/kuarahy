<script lang="ts">
  import { flip } from "svelte/animate";
  import { fly, blur } from "svelte/transition";
  import { cubicOut } from "svelte/easing";
  import { prefersReducedMotion } from "svelte/motion";
  import Notification from "../components/Notification.svelte";
  import ToastTimer from "./ToastTimer.svelte";
  import { toasts, dismissToast } from "./toast.svelte.js";
  import { cn } from "../utils.js";

  type Position = "top-left" | "top-center" | "top-right" | "bottom-left" | "bottom-center" | "bottom-right";
  let { position = "bottom-right", class: className }: { position?: Position; class?: string } = $props();

  const top = $derived(position.startsWith("top"));
  const side = $derived(position.endsWith("left") ? -1 : position.endsWith("right") ? 1 : 0);

  const places: Record<Position, string> = {
    "top-left": "top-0 left-0 items-start",
    "top-center": "top-0 left-1/2 -translate-x-1/2 items-center",
    "top-right": "top-0 right-0 items-end",
    "bottom-left": "bottom-0 left-0 items-start",
    "bottom-center": "bottom-0 left-1/2 -translate-x-1/2 items-center",
    "bottom-right": "bottom-0 right-0 items-end",
  };

  const still = $derived(prefersReducedMotion.current);
  const enter = (node: Element) =>
    fly(node, still ? { duration: 0 } : { y: top ? -24 : 24, x: side * 12, duration: 420, easing: cubicOut, opacity: 0 });
  const leave = (node: Element) =>
    still ? fly(node, { duration: 0 }) : side ? fly(node, { x: side * 80, duration: 260, opacity: 0 }) : blur(node, { duration: 220, amount: 6 });
</script>

<!-- En móvil ocupa todo el ancho; en escritorio, una columna de 24rem. -->
<section
  aria-label="Notificaciones"
  class={cn(
    "pointer-events-none fixed z-[60] flex w-full max-w-full flex-col gap-2 p-3 sm:w-auto sm:p-5",
    top && "flex-col-reverse",
    places[position],
    className,
  )}
>
  {#each toasts as t (t.id)}
    <div class="pointer-events-auto w-full sm:w-96" animate:flip={{ duration: still ? 0 : 300 }} in:enter out:leave>
      <ToastTimer duration={t.duration} onDone={() => dismissToast(t.id)}>
        <Notification
          status={t.status}
          title={t.title}
          description={t.description}
          timestamp={t.timestamp}
          icon={t.icon}
          avatar={t.avatar}
          actions={t.actions}
          onDismiss={() => dismissToast(t.id)}
        />
      </ToastTimer>
    </div>
  {/each}
</section>
