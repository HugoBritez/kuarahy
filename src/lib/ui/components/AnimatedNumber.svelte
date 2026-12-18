<script lang="ts">
  import { Tween } from "svelte/motion";
  import { cubicOut } from "svelte/easing";

  /**
   * Número que cuenta hasta su valor al aparecer y al cambiar. `format`
   * decide cómo se muestra (por defecto miles con punto, es-PY).
   */
  let {
    value,
    format = (n: number) => Math.round(n).toLocaleString("es-PY"),
    duration = 900,
    class: className = "",
  }: { value: number; format?: (n: number) => string; duration?: number; class?: string } = $props();

  const tween = new Tween(0, { duration: () => duration, easing: cubicOut });
  $effect(() => {
    tween.target = value;
  });
</script>

<span class="tabular-nums {className}">{format(tween.current)}</span>
