<script lang="ts">
  import { cn } from "../utils.js";

  let { class: className = "" }: { class?: string } = $props();
</script>

<div class={cn("sheen rounded-control bg-default", className)} aria-hidden="true"></div>
