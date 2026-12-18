<script lang="ts">
  import type { Snippet } from "svelte";
  import { Search } from "@lucide/svelte";
  import { cn, fieldClass } from "../utils.js";
  import Select from "../components/Select.svelte";
  import type { ListItem } from "../types.js";

  /**
   * Estructura de una pantalla de listado: barra con búsqueda, conteo, orden,
   * acciones y filtros; abajo el contenido (DataTable, MobileList, estados).
   */
  type Props = {
    search?: string;
    searchPlaceholder?: string;
    /** Sin onSearch no se muestra el buscador. */
    searchable?: boolean;
    resultLabel: string;
    sortOptions?: ListItem[];
    sort?: string;
    /** Botones a la derecha del conteo (exportar, crear, menú). */
    actions?: Snippet;
    /** Fila de filtros debajo (chips, período, etc.). */
    filters?: Snippet;
    children: Snippet;
    class?: string;
  };

  let {
    search = $bindable(""),
    searchPlaceholder = "Buscar…",
    searchable = true,
    resultLabel,
    sortOptions,
    sort = $bindable(""),
    actions,
    filters,
    children,
    class: className,
  }: Props = $props();
</script>

<section class={cn("flex w-full max-w-[1600px] min-w-0 flex-col gap-5", className)}>
  <div class="flex min-w-0 flex-col gap-3 rounded-panel bg-surface-secondary p-2.5">
    <div class="flex min-w-0 flex-col gap-3 lg:flex-row lg:items-center">
      {#if searchable}
        <div class="relative min-w-0 flex-1">
          <Search class="pointer-events-none absolute top-1/2 left-3.5 z-1 size-4 -translate-y-1/2 text-muted" />
          <input
            bind:value={search}
            type="search"
            aria-label={searchPlaceholder}
            placeholder={searchPlaceholder}
            class={cn(fieldClass, "bg-control ps-10 shadow-field hover:bg-control-hover")}
          />
        </div>
      {/if}
      <div class={cn("flex min-w-0 flex-wrap items-center gap-2", !searchable && "flex-1")}>
        <span class="me-auto w-full text-sm whitespace-nowrap text-muted sm:w-auto lg:me-1">{resultLabel}</span>
        {#if sortOptions}
          <Select items={sortOptions} bind:value={sort} placeholder="Ordenar" class="w-44" />
        {/if}
        {@render actions?.()}
      </div>
    </div>
    {@render filters?.()}
  </div>
  {@render children()}
</section>
