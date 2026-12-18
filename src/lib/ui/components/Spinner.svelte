<script lang="ts">
  import { cn } from "../utils.js";

  let { class: className = "" }: { class?: string } = $props();
</script>

<svg
  class={cn("size-5 animate-spin text-current", className)}
  viewBox="0 0 24 24"
  fill="none"
  role="status"
  aria-label="Cargando"
>
  <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-opacity="0.25" stroke-width="3" />
  <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" stroke-width="3" stroke-linecap="round" />
</svg>
