<script lang="ts">
  import type { Snippet } from "svelte";
  import { cn } from "../utils.js";

  let { label, strong = false, children }: { label: string; strong?: boolean; children: Snippet } = $props();
</script>

<div class="flex justify-between gap-3">
  <dt class={strong ? "font-medium text-foreground" : "text-muted"}>{label}</dt>
  <dd class={cn("min-w-0 text-right text-foreground tabular-nums", strong && "text-lg font-semibold")}>
    {@render children()}
  </dd>
</div>
