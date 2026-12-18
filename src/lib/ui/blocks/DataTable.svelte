<script lang="ts" module>
  export type Column = {
    key: string;
    label: string;
    align?: "start" | "end" | "center";
    sortable?: boolean;
    class?: string;
  };
</script>

<script lang="ts" generics="T">
  import type { Snippet } from "svelte";
  import { ArrowDown, ArrowUp } from "@lucide/svelte";
  import { cn } from "../utils.js";

  /**
   * Tabla de listado. Cada celda se dibuja con el snippet `cell(row, column)`;
   * sin él muestra row[column.key]. El orden lo maneja quien la usa
   * (bind:sort) para poder ordenar en el servidor.
   */
  type Props = {
    columns: Column[];
    rows: T[];
    rowKey: (row: T) => string | number;
    cell?: Snippet<[T, Column]>;
    sort?: { key: string; dir: "asc" | "desc" } | null;
    onRowClick?: (row: T) => void;
    /** Oculta la tabla debajo de md (para usar MobileList ahí). */
    hideOnMobile?: boolean;
    class?: string;
  };

  let {
    columns,
    rows,
    rowKey,
    cell,
    sort = $bindable(null),
    onRowClick,
    hideOnMobile = false,
    class: className,
  }: Props = $props();

  const alignClass = { start: "text-start", end: "text-end", center: "text-center" };

  function toggleSort(column: Column) {
    if (!column.sortable) return;
    sort =
      sort?.key !== column.key
        ? { key: column.key, dir: "asc" }
        : sort.dir === "asc"
          ? { key: column.key, dir: "desc" }
          : null;
  }
</script>

<div class={cn("overflow-hidden rounded-panel bg-surface-secondary p-1", hideOnMobile && "hidden md:block", className)}>
  <div class="overflow-x-auto">
    <table class="w-full border-separate border-spacing-0 text-sm">
      <thead>
        <tr>
          {#each columns as column (column.key)}
            <th
              scope="col"
              aria-sort={sort?.key === column.key ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}
              class={cn("px-4 py-2.5 text-xs font-medium whitespace-nowrap text-muted", alignClass[column.align ?? "start"], column.class)}
            >
              {#if column.sortable}
                <button
                  type="button"
                  class={cn(
                    "inline-flex cursor-pointer items-center gap-1 rounded-lg outline-none hover:text-foreground focus-visible:focus-ring",
                    sort?.key === column.key && "text-foreground",
                  )}
                  onclick={() => toggleSort(column)}
                >
                  {column.label}
                  {#if sort?.key === column.key}
                    {#if sort.dir === "asc"}<ArrowUp class="size-3" />{:else}<ArrowDown class="size-3" />{/if}
                  {/if}
                </button>
              {:else}
                {column.label}
              {/if}
            </th>
          {/each}
        </tr>
      </thead>
      <tbody class="[&>tr:first-child>td:first-child]:rounded-tl-tile [&>tr:first-child>td:last-child]:rounded-tr-tile [&>tr:last-child>td]:border-b-0 [&>tr:last-child>td:first-child]:rounded-bl-tile [&>tr:last-child>td:last-child]:rounded-br-tile">
        {#each rows as row, index (rowKey(row))}
          <tr
            style:--i={Math.min(index, 12)}
            class={cn("group stagger animate-row-in", onRowClick && "cursor-pointer")}
            onclick={onRowClick ? () => onRowClick(row) : undefined}
            onkeydown={onRowClick ? (e) => e.key === "Enter" && onRowClick(row) : undefined}
            tabindex={onRowClick ? 0 : undefined}
          >
            {#each columns as column (column.key)}
              <td
                class={cn(
                  "border-b border-separator/60 bg-surface px-4 py-3 align-middle text-foreground transition-colors duration-100",
                  onRowClick && "group-hover:bg-surface-hover group-focus-visible:bg-accent-soft",
                  alignClass[column.align ?? "start"],
                  column.align === "end" && "tabular-nums",
                  column.class,
                )}
              >
                {#if cell}{@render cell(row, column)}{:else}{String((row as Record<string, unknown>)[column.key] ?? "")}{/if}
              </td>
            {/each}
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
</div>
