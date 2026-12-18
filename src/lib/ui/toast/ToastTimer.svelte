<script lang="ts">
  import { untrack, type Snippet } from "svelte";

  // Cuenta el tiempo del aviso y lo pausa mientras el puntero o el foco están encima.
  let { duration, onDone, children }: { duration: number; onDone: () => void; children: Snippet } = $props();

  let paused = $state(false);
  let left = $state(0);

  $effect(() => {
    left = duration;
  });

  $effect(() => {
    if (!duration || paused) return;
    const started = performance.now();
    const timer = setTimeout(onDone, untrack(() => left));
    return () => {
      clearTimeout(timer);
      left = Math.max(0, left - (performance.now() - started));
    };
  });
</script>

<div
  role="presentation"
  class="relative overflow-hidden rounded-panel"
  onpointerenter={() => (paused = true)}
  onpointerleave={() => (paused = false)}
  onfocusin={() => (paused = true)}
  onfocusout={() => (paused = false)}
>
  {@render children()}
  {#if duration}
    <!-- Medidor del tiempo que falta; se frena junto con el contador. -->
    <span
      aria-hidden="true"
      class="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] origin-left rounded-e-full bg-accent"
      style:animation="toast-progress {duration}ms linear forwards"
      style:animation-play-state={paused ? "paused" : "running"}
    ></span>
  {/if}
</div>

<style>
  @keyframes -global-toast-progress {
    from {
      transform: scaleX(1);
    }
    to {
      transform: scaleX(0);
    }
  }
</style>
