<script lang="ts">
  import { Pagination } from "bits-ui";
  import { ChevronLeft, ChevronRight } from "@lucide/svelte";

  /** Paginación debajo de un listado: "1–20 de 134" y las páginas. */
  let {
    page = $bindable(1),
    total,
    pageSize = 20,
    onPageChange,
  }: { page?: number; total: number; pageSize?: number; onPageChange?: (page: number) => void } = $props();

  const first = $derived(total === 0 ? 0 : (page - 1) * pageSize + 1);
  const last = $derived(Math.min(page * pageSize, total));
  const btn =
    "press inline-flex h-8 min-w-8 cursor-pointer items-center justify-center gap-1 rounded-control border border-transparent px-2 text-sm font-medium outline-none hover:bg-default focus-visible:focus-ring disabled:pointer-events-none disabled:opacity-40";
</script>

{#if total > pageSize}
  <div class="flex flex-col items-center justify-between gap-3 sm:flex-row">
    <p class="text-sm text-muted tabular-nums">{first}–{last} de {total}</p>
    <Pagination.Root count={total} perPage={pageSize} bind:page siblingCount={1} {onPageChange}>
      {#snippet children({ pages })}
        <div class="flex items-center gap-1">
          <Pagination.PrevButton class={btn}><ChevronLeft class="size-4" /><span class="hidden sm:inline">Anterior</span></Pagination.PrevButton>
          {#each pages as p (p.key)}
            {#if p.type === "ellipsis"}
              <span class="px-1 text-muted">…</span>
            {:else}
              <Pagination.Page
                page={p}
                class="{btn} tabular-nums data-selected:border-field-border data-selected:bg-control data-selected:shadow-field"
              >
                {p.value}
              </Pagination.Page>
            {/if}
          {/each}
          <Pagination.NextButton class={btn}><span class="hidden sm:inline">Siguiente</span><ChevronRight class="size-4" /></Pagination.NextButton>
        </div>
      {/snippet}
    </Pagination.Root>
  </div>
{/if}
