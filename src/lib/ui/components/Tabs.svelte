<script lang="ts">
  import { Tabs } from "bits-ui";
  import { cn } from "../utils.js";
  import type { TabItem } from "../types.js";

  /**
   * Pestañas con un indicador que se desliza hasta la activa.
   * - underline: línea de marca bajo la pestaña (secciones de una pantalla).
   * - pill: pastilla redonda, de marca o gris (vistas y filtros).
   * - segmented: control segmentado sobre un carril gris.
   * El contenido de cada pestaña va como children con <TabsContent value="...">.
   */
  type Props = Omit<Tabs.RootProps, "child"> & {
    items: TabItem[];
    variant?: "underline" | "pill" | "segmented";
    /** Solo para pill. */
    color?: "accent" | "gray";
    /** Altura del control en pill y segmented. */
    size?: "sm" | "md";
    fullWidth?: boolean;
    listClass?: string;
  };

  let {
    value = $bindable(""),
    items,
    variant = "underline",
    color = "accent",
    size = "sm",
    fullWidth = false,
    class: className,
    listClass,
    children,
    ...rest
  }: Props = $props();

  let list = $state<HTMLElement | null>(null);
  let mark = $state({ left: 0, width: 0, top: 0, height: 0, ready: false });

  function measure() {
    const active = list?.querySelector<HTMLElement>("[data-state=active]");
    if (!active) return;
    mark = {
      left: active.offsetLeft,
      width: active.offsetWidth,
      top: active.offsetTop,
      height: active.offsetHeight,
      ready: true,
    };
  }

  $effect(() => {
    void value;
    void items;
    void variant;
    void size;
    measure();
  });

  $effect(() => {
    if (!list) return;
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  });

  const pillOn = $derived(color === "gray" ? "data-[state=active]:text-foreground" : "data-[state=active]:text-accent-foreground");

  const styles = $derived({
    underline: {
      list: "flex w-full gap-1 border-b border-border",
      mark: "bottom-0 h-0.5 rounded-full bg-accent",
      trigger:
        "h-10 gap-2 px-2.5 text-muted hover:text-foreground data-[state=active]:text-accent [&[data-state=active]_[data-count]]:bg-accent-soft [&[data-state=active]_[data-count]]:text-accent-soft-foreground",
    },
    pill: {
      list: "inline-flex w-fit gap-1",
      mark: cn("rounded-full", color === "gray" ? "bg-default" : "bg-accent shadow-[0_1px_2px_rgb(18_18_18/0.12)]"),
      trigger: cn(
        size === "md" ? "h-10 sm:h-9 px-3.5" : "h-8 px-3",
        "gap-1.5 rounded-full text-muted hover:bg-default-soft hover:text-foreground data-[state=active]:hover:bg-transparent",
        pillOn,
        color === "accent" && "[&[data-state=active]_[data-count]]:bg-white/20 [&[data-state=active]_[data-count]]:text-accent-foreground",
      ),
    },
    segmented: {
      list: cn("inline-flex w-fit gap-0.5 rounded-field bg-surface-tertiary", size === "md" ? "p-1" : "p-0.5"),
      mark: "rounded-control bg-control shadow-[0_1px_2px_rgb(18_18_18/0.08),0_0_0_1px_rgb(18_18_18/0.04)]",
      trigger: cn(
        size === "md" ? "h-9 px-4" : "h-8 px-3.5",
        "flex-1 justify-center gap-1.5 rounded-control text-muted hover:text-foreground data-[state=active]:text-foreground",
      ),
    },
  }[variant]);
</script>

<Tabs.Root bind:value class={cn("flex flex-col gap-3", className)} {...rest}>
  <Tabs.List bind:ref={list} class={cn("relative max-w-full overflow-x-auto [scrollbar-width:none]", styles.list, fullWidth && "flex w-full", listClass)}>
    <span
      aria-hidden="true"
      class={cn(
        "absolute",
        styles.mark,
        mark.ready ? "transition-[left,width] duration-300 ease-(--ease-out-expo)" : "opacity-0",
      )}
      style:left="{mark.left}px"
      style:width="{mark.width}px"
      style:top={variant === "underline" ? undefined : `${mark.top}px`}
      style:height={variant === "underline" ? undefined : `${mark.height}px`}
    ></span>
    {#each items as item (item.value)}
      <Tabs.Trigger
        value={item.value}
        disabled={item.disabled}
        class={cn(
          "press relative z-1 flex cursor-pointer items-center text-sm font-medium whitespace-nowrap outline-none transition-colors duration-200 focus-visible:focus-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
          fullWidth && "flex-1 justify-center",
          styles.trigger,
        )}
      >
        {#if item.icon}<item.icon />{/if}
        {item.label}
        {#if item.count !== undefined}
          <span
            data-count
            class="rounded-md bg-default-soft px-1.5 py-px text-xs font-medium text-muted tabular-nums transition-colors duration-200"
          >
            {item.count}
          </span>
        {/if}
      </Tabs.Trigger>
    {/each}
  </Tabs.List>
  {@render children?.()}
</Tabs.Root>
