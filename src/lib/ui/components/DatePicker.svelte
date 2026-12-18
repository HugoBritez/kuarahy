<script lang="ts">
  import { DatePicker } from "bits-ui";
  import type { DateValue } from "@internationalized/date";
  import { CalendarDays, ChevronLeft, ChevronRight } from "@lucide/svelte";
  import { cn, fieldClass, overlayClass } from "../utils.js";

  /** Fecha con campo escribible y calendario. Formato es-PY (dd/mm/aaaa). */
  type Props = {
    value?: DateValue;
    minValue?: DateValue;
    maxValue?: DateValue;
    disabled?: boolean;
    invalid?: boolean;
    locale?: string;
    class?: string;
    onValueChange?: (value: DateValue | undefined) => void;
  };

  let {
    value = $bindable(),
    minValue,
    maxValue,
    disabled,
    invalid = false,
    locale = "es-PY",
    class: className,
    onValueChange,
  }: Props = $props();

  const nav =
    "inline-flex size-8 cursor-pointer items-center justify-center rounded-full text-muted outline-none hover:bg-default focus-visible:focus-ring";
</script>

<DatePicker.Root bind:value {minValue} {maxValue} {disabled} {locale} {onValueChange} weekStartsOn={1} weekdayFormat="short" fixedWeeks>
  <DatePicker.Input
    aria-invalid={invalid || undefined}
    class={cn(fieldClass, "flex items-center select-none", className)}
  >
    {#snippet children({ segments })}
      <div class="flex flex-1 items-center">
        {#each segments as { part, value: segValue }, i (i)}
          {#if part === "literal"}
            <DatePicker.Segment {part} class="px-px text-muted">{segValue}</DatePicker.Segment>
          {:else}
            <DatePicker.Segment
              {part}
              class="rounded-md px-0.5 tabular-nums outline-none focus:bg-accent-soft focus:text-accent-soft-foreground aria-[valuetext=Empty]:text-field-placeholder"
            >
              {segValue}
            </DatePicker.Segment>
          {/if}
        {/each}
      </div>
      <DatePicker.Trigger
        class="-me-1.5 inline-flex size-7 cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-default-hover"
        aria-label="Abrir calendario"
      >
        <CalendarDays class="size-4" />
      </DatePicker.Trigger>
    {/snippet}
  </DatePicker.Input>
  <DatePicker.Portal>
    <DatePicker.Content sideOffset={6} collisionPadding={8} class={cn(overlayClass, "p-3")}>
      <DatePicker.Calendar>
        {#snippet children({ months, weekdays })}
          <DatePicker.Header class="mb-2 flex items-center justify-between">
            <DatePicker.PrevButton class={nav}><ChevronLeft class="size-4" /></DatePicker.PrevButton>
            <DatePicker.Heading class="text-sm font-medium first-letter:uppercase" />
            <DatePicker.NextButton class={nav}><ChevronRight class="size-4" /></DatePicker.NextButton>
          </DatePicker.Header>
          {#each months as month (month.value.toString())}
            <DatePicker.Grid class="border-collapse select-none">
              <DatePicker.GridHead>
                <DatePicker.GridRow class="flex">
                  {#each weekdays as day, d (d)}
                    <DatePicker.HeadCell class="w-9 text-center text-xs font-normal text-muted first-letter:uppercase">
                      {day.replace(".", "").slice(0, 2)}
                    </DatePicker.HeadCell>
                  {/each}
                </DatePicker.GridRow>
              </DatePicker.GridHead>
              <DatePicker.GridBody>
                {#each month.weeks as week, w (w)}
                  <DatePicker.GridRow class="mt-1 flex">
                    {#each week as date (date.toString())}
                      <DatePicker.Cell {date} month={month.value} class="p-0">
                        <DatePicker.Day
                          class="inline-flex size-9 cursor-pointer items-center justify-center rounded-full text-sm tabular-nums outline-none hover:bg-default focus-visible:focus-ring data-disabled:pointer-events-none data-disabled:opacity-40 data-outside-month:text-muted/60 data-selected:bg-accent data-selected:font-medium data-selected:text-accent-foreground data-today:font-semibold data-today:text-accent data-selected:data-today:text-accent-foreground data-unavailable:line-through"
                        />
                      </DatePicker.Cell>
                    {/each}
                  </DatePicker.GridRow>
                {/each}
              </DatePicker.GridBody>
            </DatePicker.Grid>
          {/each}
        {/snippet}
      </DatePicker.Calendar>
    </DatePicker.Content>
  </DatePicker.Portal>
</DatePicker.Root>
