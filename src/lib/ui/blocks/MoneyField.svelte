<script lang="ts">
  import { tick } from "svelte";
  import { cn, fieldClass } from "../utils.js";

  /**
   * Monto en guaraníes: "Gs." fijo adelante y separador de miles mientras se
   * escribe (80.000). Vacío = null. Solo enteros. `hero` es el monto
   * protagonista, grande y sin caja (cobro, caja).
   */
  type Props = {
    value?: number | null;
    size?: "sm" | "md" | "lg";
    appearance?: "field" | "hero";
    min?: number;
    max?: number;
    placeholder?: string;
    invalid?: boolean;
    disabled?: boolean;
    id?: string;
    autofocus?: boolean;
    class?: string;
    "aria-label"?: string;
    onEnter?: () => void;
  };

  let {
    value = $bindable(null),
    size = "md",
    appearance = "field",
    min,
    max,
    placeholder = "0",
    invalid = false,
    disabled,
    id,
    autofocus,
    class: className,
    "aria-label": ariaLabel,
    onEnter,
  }: Props = $props();

  const grouping = new Intl.NumberFormat("es-PY", { maximumFractionDigits: 0 });
  const MAX_DIGITS = 15;
  let input = $state<HTMLInputElement | null>(null);
  const text = $derived(value === null || Number.isNaN(value) ? "" : grouping.format(value));
  $effect(() => {
    if (autofocus) input?.focus();
  });

  const outOfRange = $derived(value !== null && min !== undefined && value < min);

  const sizes = {
    sm: { input: "h-10 sm:h-10 text-base sm:text-base font-semibold ps-9", prefix: "start-3 text-sm" },
    md: { input: "h-12 sm:h-12 text-lg sm:text-lg font-semibold ps-11", prefix: "start-3.5 text-base" },
    lg: { input: "h-14 sm:h-14 text-2xl sm:text-2xl font-bold ps-14", prefix: "start-4 text-lg" },
  };

  function caretAfterDigits(s: string, digits: number) {
    if (digits <= 0) return 0;
    let seen = 0;
    for (let i = 0; i < s.length; i++) {
      if (/\d/.test(s[i]!)) seen++;
      if (seen === digits) return i + 1;
    }
    return s.length;
  }

  async function oninput(e: Event & { currentTarget: HTMLInputElement }) {
    const el = e.currentTarget;
    const raw = el.value;
    const caret = el.selectionStart ?? raw.length;
    const digits = raw.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, MAX_DIGITS);
    const digitsBeforeCaret = Math.min(raw.slice(0, caret).replace(/\D/g, "").length, digits.length);
    if (digits === "") value = null;
    else value = max !== undefined ? Math.min(Number(digits), max) : Number(digits);
    el.value = text;
    await tick();
    const pos = caretAfterDigits(el.value, digitsBeforeCaret);
    el.setSelectionRange(pos, pos);
  }
</script>

{#if appearance === "hero"}
  <div class={cn("flex items-baseline justify-center gap-2", className)}>
    <span aria-hidden="true" class="text-2xl font-semibold text-muted">Gs.</span>
    <input
      bind:this={input}
      {id}
      value={text}
      {oninput}
      {placeholder}
      {disabled}
      aria-label={ariaLabel}
      aria-invalid={invalid || outOfRange || undefined}
      inputmode="numeric"
      autocomplete="off"
      onfocus={(e) => e.currentTarget.select()}
      onkeydown={(e) => e.key === "Enter" && onEnter?.()}
      style:width="{Math.max((text || placeholder).length, 1) + 0.6}ch"
      class="h-14 max-w-full min-w-0 bg-transparent p-0 text-5xl font-bold text-foreground tabular-nums outline-none aria-invalid:text-danger"
    />
  </div>
{:else}
  <div class={cn("relative", className)}>
    <span
      aria-hidden="true"
      class={cn("pointer-events-none absolute top-1/2 z-1 -translate-y-1/2 font-semibold text-muted", sizes[size].prefix)}
    >
      Gs.
    </span>
    <input
      bind:this={input}
      {id}
      value={text}
      {oninput}
      {placeholder}
      {disabled}
      aria-label={ariaLabel}
      aria-invalid={invalid || outOfRange || undefined}
      inputmode="numeric"
      autocomplete="off"
      onfocus={(e) => e.currentTarget.select()}
      onkeydown={(e) => e.key === "Enter" && onEnter?.()}
      class={cn(fieldClass, "tabular-nums", sizes[size].input)}
    />
  </div>
{/if}
