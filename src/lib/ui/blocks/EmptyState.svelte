<script lang="ts">
  import type { Component, Snippet } from "svelte";
  import { cn } from "../utils.js";

  /** Lista vacía, sin resultados o con error. El tono cambia el ícono y el borde. */
  let {
    title,
    description,
    icon: Icon,
    tone = "default",
    action,
    class: className,
  }: {
    title: string;
    description?: string;
    icon?: Component;
    tone?: "default" | "muted" | "danger";
    action?: Snippet;
    class?: string;
  } = $props();

  const box = {
    default: "border-dashed border-border bg-surface",
    muted: "border-dashed border-border bg-surface",
    danger: "border-danger/30 bg-danger-soft",
  };
  const iconBox = {
    default: "size-14 rounded-tile bg-soft-indigo text-accent shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--accent)_15%,transparent)]",
    muted: "text-muted",
    danger: "text-danger",
  };
</script>

<div
  class={cn("flex min-h-64 animate-enter flex-col items-center justify-center gap-4 rounded-panel border p-6 text-center", box[tone], className)}
>
  {#if Icon}
    <div class={cn("flex items-center justify-center", iconBox[tone])}><Icon class="size-7" /></div>
  {/if}
  <div class="flex max-w-sm flex-col gap-1">
    <h2 class={cn("font-semibold text-foreground", tone === "default" && "text-lg")}>{title}</h2>
    {#if description}<p class="text-sm text-muted">{description}</p>{/if}
  </div>
  {@render action?.()}
</div>
