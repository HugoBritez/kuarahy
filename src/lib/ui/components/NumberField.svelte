<script lang="ts">
  import { tick } from "svelte";
  import { Minus, Plus } from "@lucide/svelte";
  import { cn, fieldClass } from "../utils.js";

  /**
   * Campo numérico con separador de miles mientras se escribe (1.250.000) y
   * botones − / +. El valor siempre es un número simple (o null si está vacío):
   * - format="currency": monto con su símbolo (Gs. por defecto, sin decimales).
   * - format="percent": el valor es la fracción, 0.25 se ve como 25 %.
   * - unit: texto al final, como "kg" o "u.".
   * min y max se aplican al salir del campo; las flechas, Inicio y Fin también funcionan.
   */
  type Props = {
    value?: number | null;
    format?: "number" | "currency" | "percent";
    /** Código ISO de la moneda. */
    currency?: string;
    unit?: string;
    /** Decimales permitidos. Por defecto salen de la moneda o del step. */
    decimals?: number;
    min?: number;
    max?: number;
    step?: number;
    steppers?: boolean;
    size?: "sm" | "md";
    locale?: string;
    placeholder?: string;
    invalid?: boolean;
    disabled?: boolean;
    id?: string;
    class?: string;
    "aria-label"?: string;
    onEnter?: () => void;
  };

  let {
    value = $bindable(null),
    format = "number",
    currency = "PYG",
    unit,
    decimals,
    min,
    max,
    step = 1,
    steppers = true,
    size = "md",
    locale = "es-PY",
    placeholder,
    invalid = false,
    disabled,
    id,
    class: className,
    "aria-label": ariaLabel,
    onEnter,
  }: Props = $props();

  // Porcentaje: se escribe 25 y se guarda 0.25.
  const scale = $derived(format === "percent" ? 100 : 1);

  const currencyParts = $derived(
    format === "currency"
      ? new Intl.NumberFormat(locale, { style: "currency", currency }).formatToParts(1)
      : [],
  );
  const prefix = $derived.by(() => {
    const i = currencyParts.findIndex((p) => p.type === "currency");
    const n = currencyParts.findIndex((p) => p.type === "integer");
    return i !== -1 && i < n ? currencyParts[i]!.value : undefined;
  });
  const suffix = $derived.by(() => {
    if (format === "percent") return "%";
    const i = currencyParts.findIndex((p) => p.type === "currency");
    const n = currencyParts.findIndex((p) => p.type === "integer");
    if (i > n) return currencyParts[i]!.value;
    return unit;
  });

  const decimalsOf = (n: number) => (String(n).split(".")[1] ?? "").length;
  const maxDecimals = $derived(
    decimals ??
      (format === "currency"
        ? new Intl.NumberFormat(locale, { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 0
        : decimalsOf(Number((step * scale).toPrecision(12)))),
  );

  const grouping = $derived(new Intl.NumberFormat(locale, { maximumFractionDigits: maxDecimals }));
  // Fuera de edición una moneda con centavos muestra siempre sus decimales (12,50).
  const display = $derived(
    new Intl.NumberFormat(locale, {
      minimumFractionDigits: format === "currency" ? maxDecimals : 0,
      maximumFractionDigits: maxDecimals,
    }),
  );
  const decimalSep = $derived(
    new Intl.NumberFormat(locale).formatToParts(1.1).find((p) => p.type === "decimal")?.value ?? ",",
  );

  const round = (n: number) => Number(n.toFixed(maxDecimals + (scale === 100 ? 2 : 0)));
  const clamp = (n: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n));

  // Mientras se escribe se respeta lo tipeado (ej. "12," a medio escribir).
  let draft = $state<string | null>(null);
  const text = $derived(
    draft ?? (value === null || Number.isNaN(value) ? "" : display.format(round(value * scale))),
  );

  const atMin = $derived(value !== null && min !== undefined && value <= min);
  const atMax = $derived(value !== null && max !== undefined && value >= max);
  const outOfRange = $derived(
    value !== null && ((min !== undefined && value < min) || (max !== undefined && value > max)),
  );

  let input = $state<HTMLInputElement | null>(null);
  let prefixWidth = $state(0);

  /** Agrupa los miles de la parte entera y deja la parte decimal como se escribió. */
  function shape(raw: string) {
    const negative = (min === undefined || min < 0) && raw.trim().startsWith("-");
    const [intRaw = "", ...rest] = raw.split(decimalSep);
    const intDigits = intRaw.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 15);
    const hasDecimal = maxDecimals > 0 && rest.length > 0;
    const decDigits = rest.join("").replace(/\D/g, "").slice(0, maxDecimals);
    const intText = intDigits === "" ? (hasDecimal ? "0" : "") : grouping.format(Number(intDigits));
    const shown = (negative ? "-" : "") + intText + (hasDecimal ? decimalSep + decDigits : "");
    const num = intDigits === "" && !hasDecimal ? null : Number(`${negative ? "-" : ""}${intDigits || 0}.${decDigits || 0}`);
    return { shown, num };
  }

  // Cuenta dígitos y la coma antes del cursor para devolverlo al mismo lugar.
  const isMark = (ch: string) => /\d/.test(ch) || ch === decimalSep;
  function caretAfter(s: string, marks: number) {
    if (marks <= 0) return s.startsWith("-") ? 1 : 0;
    let seen = 0;
    for (let i = 0; i < s.length; i++) {
      if (isMark(s[i]!)) seen++;
      if (seen === marks) return i + 1;
    }
    return s.length;
  }

  async function oninput(e: Event & { currentTarget: HTMLInputElement }) {
    const el = e.currentTarget;
    const caret = el.selectionStart ?? el.value.length;
    const marks = [...el.value.slice(0, caret)].filter(isMark).length;
    const { shown, num } = shape(el.value);
    draft = shown;
    value = num === null ? null : round(num / scale);
    el.value = shown;
    await tick();
    const pos = caretAfter(el.value, marks);
    el.setSelectionRange(pos, pos);
  }

  function commit() {
    draft = null;
    if (value !== null) value = round(clamp(value));
  }

  function stepBy(direction: 1 | -1) {
    if (disabled) return;
    draft = null;
    const base = value ?? (direction === 1 ? (min ?? 0) - step : (max ?? 0) + step);
    value = round(clamp(base + direction * step));
  }

  function onkeydown(e: KeyboardEvent) {
    if (e.key === "ArrowUp") stepBy(1);
    else if (e.key === "ArrowDown") stepBy(-1);
    else if (e.key === "Home" && min !== undefined) (draft = null), (value = min);
    else if (e.key === "End" && max !== undefined) (draft = null), (value = max);
    else if (e.key === "Enter") {
      commit();
      onEnter?.();
      return;
    } else return;
    e.preventDefault();
  }

  const sizes = { sm: "h-9 sm:h-9 text-sm", md: "" };
  const stepperClass =
    "press flex size-7 items-center justify-center rounded-full text-muted transition-colors hover:bg-default-soft hover:text-foreground disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-3.5";
</script>

<div class={cn("group relative w-full", className)}>
  {#if prefix}
    <span
      bind:clientWidth={prefixWidth}
      aria-hidden="true"
      class="pointer-events-none absolute inset-y-0 start-3.5 flex items-center text-muted"
    >
      {prefix}
    </span>
  {/if}
  <input
    bind:this={input}
    {id}
    value={text}
    {oninput}
    {onkeydown}
    onblur={commit}
    {placeholder}
    {disabled}
    role="spinbutton"
    aria-label={ariaLabel}
    aria-valuenow={value ?? undefined}
    aria-valuemin={min}
    aria-valuemax={max}
    aria-valuetext={text ? [prefix, text, suffix].filter(Boolean).join(" ") : undefined}
    aria-invalid={invalid || outOfRange || undefined}
    inputmode={maxDecimals > 0 ? "decimal" : "numeric"}
    autocomplete="off"
    style:padding-inline-start={prefix ? `calc(${prefixWidth}px + 1.25rem)` : undefined}
    class={cn(
      fieldClass,
      "tabular-nums",
      sizes[size],
      steppers ? (suffix ? "pe-24" : "pe-18") : suffix && "pe-10",
    )}
  />
  <span class="absolute inset-y-0 end-1.5 flex items-center gap-0.5">
    {#if suffix}
      <span aria-hidden="true" class={cn("pointer-events-none text-muted", steppers ? "me-1" : "me-2")}>{suffix}</span>
    {/if}
    {#if steppers}
      <button
        type="button"
        tabindex="-1"
        aria-label="Restar"
        class={stepperClass}
        disabled={disabled || atMin}
        onclick={() => stepBy(-1)}
      >
        <Minus />
      </button>
      <button
        type="button"
        tabindex="-1"
        aria-label="Sumar"
        class={stepperClass}
        disabled={disabled || atMax}
        onclick={() => stepBy(1)}
      >
        <Plus />
      </button>
    {/if}
  </span>
</div>
