<script lang="ts">
  import type { Snippet } from "svelte";
  import { AlertDialog } from "bits-ui";
  import { buttonVariants } from "./Button.svelte";
  import Spinner from "./Spinner.svelte";

  /**
   * Confirmación centrada (también en el teléfono). Si onConfirm devuelve una
   * promesa, el botón espera y el diálogo se cierra al terminar.
   */
  type Props = {
    open?: boolean;
    title: string;
    description?: string;
    confirmLabel?: string;
    cancelLabel?: string;
    danger?: boolean;
    trigger?: Snippet<[{ props: Record<string, unknown> }]>;
    onConfirm: () => void | Promise<void>;
  };

  let {
    open = $bindable(false),
    title,
    description,
    confirmLabel = "Confirmar",
    cancelLabel = "Cancelar",
    danger = false,
    trigger,
    onConfirm,
  }: Props = $props();

  let pending = $state(false);

  async function confirm() {
    pending = true;
    try {
      await onConfirm();
      open = false;
    } finally {
      pending = false;
    }
  }
</script>

<AlertDialog.Root bind:open>
  {#if trigger}
    <AlertDialog.Trigger>
      {#snippet child({ props })}{@render trigger({ props })}{/snippet}
    </AlertDialog.Trigger>
  {/if}
  <AlertDialog.Portal>
    <AlertDialog.Overlay
      class="fixed inset-0 z-50 bg-backdrop backdrop-blur-[2px] data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0"
    />
    <AlertDialog.Content
      class="fixed top-1/2 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 flex-col gap-5 rounded-panel bg-overlay p-6 text-foreground shadow-overlay outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=open]:blur-in data-[state=open]:duration-300 data-[state=open]:ease-(--ease-out-expo)"
    >
      <div class="flex flex-col gap-1">
        <AlertDialog.Title class="text-base font-medium">{title}</AlertDialog.Title>
        {#if description}
          <AlertDialog.Description class="text-sm text-muted">{description}</AlertDialog.Description>
        {/if}
      </div>
      <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <AlertDialog.Cancel class={buttonVariants({ variant: "tertiary", class: "w-full sm:w-fit" })} disabled={pending}>
          {cancelLabel}
        </AlertDialog.Cancel>
        <AlertDialog.Action
          class={buttonVariants({ variant: danger ? "danger" : "primary", class: "w-full sm:w-fit" })}
          disabled={pending}
          onclick={confirm}
        >
          {#if pending}<Spinner class="size-4" />{/if}
          {confirmLabel}
        </AlertDialog.Action>
      </div>
    </AlertDialog.Content>
  </AlertDialog.Portal>
</AlertDialog.Root>
