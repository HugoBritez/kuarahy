<script lang="ts">
  import type { Component, Snippet } from "svelte";
  import BottomSheet from "./BottomSheet.svelte";
  import { cn } from "../utils.js";

  export type SheetAction = {
    label: string;
    description?: string;
    icon?: Component<{ class?: string }>;
    danger?: boolean;
    disabled?: boolean;
    onSelect?: () => void;
  };

  /** Lista de acciones desde abajo (el menú del teléfono). Elegir una cierra la hoja. */
  type Props = {
    open?: boolean;
    title?: string;
    description?: string;
    actions: SheetAction[];
    cancelLabel?: string;
    trigger?: Snippet<[{ props: Record<string, unknown> }]>;
  };

  let { open = $bindable(false), title, description, actions, cancelLabel = "Cancelar", trigger }: Props = $props();

  function pick(action: SheetAction) {
    open = false;
    action.onSelect?.();
  }
</script>

<BottomSheet bind:open {title} {description} {trigger}>
  <div class="flex flex-col gap-1 pb-1" role="menu">
    {#each actions as action (action.label)}
      <button
        type="button"
        role="menuitem"
        disabled={action.disabled}
        onclick={() => pick(action)}
        class={cn(
          "press flex min-h-14 w-full items-center gap-3.5 rounded-tile px-3 text-start transition-colors hover:bg-default-soft active:bg-default disabled:opacity-40",
          action.danger ? "text-danger" : "text-foreground",
        )}
      >
        {#if action.icon}
          <span
            class={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-full [&_svg]:size-5",
              action.danger ? "bg-danger-soft" : "bg-surface-secondary",
            )}
          >
            <action.icon />
          </span>
        {/if}
        <span class="flex min-w-0 flex-col">
          <span class="text-subheading">{action.label}</span>
          {#if action.description}<span class="text-caption text-muted">{action.description}</span>{/if}
        </span>
      </button>
    {/each}
  </div>
  {#snippet footer()}
    <button
      type="button"
      onclick={() => (open = false)}
      class="press h-12 rounded-full bg-default-soft text-subheading text-foreground transition-colors hover:bg-default"
    >
      {cancelLabel}
    </button>
  {/snippet}
</BottomSheet>
