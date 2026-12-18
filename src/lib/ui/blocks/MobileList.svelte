<script lang="ts">
  import type { Snippet } from "svelte";
  import { cn } from "../utils.js";

  /** Lista de tarjetas para pantallas angostas. Por defecto solo se ve debajo de md. */
  let { label, always = false, children }: { label: string; always?: boolean; children: Snippet } = $props();
</script>

<ul
  aria-label={label}
  class={cn("divide-y divide-separator overflow-hidden rounded-panel bg-surface shadow-surface", !always && "md:hidden")}
>
  {@render children()}
</ul>
