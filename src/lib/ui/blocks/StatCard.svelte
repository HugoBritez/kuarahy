<script lang="ts">
  import type { Component } from "svelte";
  import { TrendingDown, TrendingUp } from "@lucide/svelte";
  import { cn } from "../utils.js";
  import AnimatedNumber from "../components/AnimatedNumber.svelte";

  /**
   * Un número importante con su etiqueta. `delta` es la variación en % contra
   * el período anterior; `tone` colorea el valor (ingresos, egresos). Si
   * `value` es un número, cuenta hasta él al aparecer (con `format`).
   */
  let {
    label,
    value,
    format,
    hint,
    delta,
    icon: Icon,
    tone = "default",
    class: className,
  }: {
    label: string;
    value: string | number;
    format?: (n: number) => string;
    hint?: string;
    delta?: number;
    icon?: Component;
    tone?: "default" | "positive" | "negative";
    class?: string;
  } = $props();

  const toneClass = { default: "text-foreground", positive: "text-success", negative: "text-danger" };
</script>

<div class={cn("flex min-w-0 flex-col gap-1 rounded-tile bg-surface p-4 shadow-surface", className)}>
  <div class="flex items-center justify-between gap-2">
    <p class="truncate text-xs text-muted">{label}</p>
    {#if Icon}
      <span class="flex size-8 shrink-0 items-center justify-center rounded-control bg-soft-indigo text-accent">
        <Icon class="size-4" />
      </span>
    {/if}
  </div>
  <p class={cn("truncate text-xl font-semibold tracking-tight tabular-nums sm:text-2xl", toneClass[tone])}>
    {#if typeof value === "number"}<AnimatedNumber {value} {format} />{:else}{value}{/if}
  </p>
  {#if delta !== undefined || hint}
    <div class="flex items-center gap-2 text-xs">
      {#if delta !== undefined}
        <span
          class={cn(
            "inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-medium tabular-nums",
            delta >= 0 ? "bg-success-soft text-success-soft-foreground" : "bg-danger-soft text-danger-soft-foreground",
          )}
        >
          {#if delta >= 0}<TrendingUp class="size-3" />{:else}<TrendingDown class="size-3" />{/if}
          {Math.abs(delta).toLocaleString("es-PY", { maximumFractionDigits: 1 })}%
        </span>
      {/if}
      {#if hint}<span class="truncate text-muted">{hint}</span>{/if}
    </div>
  {/if}
</div>
