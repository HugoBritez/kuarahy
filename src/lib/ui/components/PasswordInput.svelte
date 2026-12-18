<script lang="ts">
  import type { Snippet } from "svelte";
  import type { HTMLInputAttributes } from "svelte/elements";
  import { Eye, EyeOff } from "@lucide/svelte";
  import Input from "./Input.svelte";

  /**
   * Campo para contraseña o PIN con botón integrado para mostrar/ocultar el valor.
   */
  type Props = Omit<HTMLInputAttributes, "value" | "type"> & {
    value?: string;
    visible?: boolean;
    invalid?: boolean;
    start?: Snippet;
    showLabel?: string;
    hideLabel?: string;
    wrapperClass?: string;
    ref?: HTMLInputElement | null;
  };

  let {
    value = $bindable(""),
    visible = $bindable(false),
    invalid = false,
    start,
    showLabel = "Mostrar contraseña",
    hideLabel = "Ocultar contraseña",
    wrapperClass,
    class: className,
    disabled,
    ref = $bindable(null),
    ...rest
  }: Props = $props();
</script>

<Input
  bind:ref
  bind:value
  type={visible ? "text" : "password"}
  {invalid}
  {disabled}
  {start}
  {wrapperClass}
  class={className}
  {...rest}
>
  {#snippet end()}
    <button
      type="button"
      {disabled}
      aria-pressed={visible}
      aria-label={visible ? hideLabel : showLabel}
      onclick={() => (visible = !visible)}
      class="press -me-1 flex size-7 cursor-pointer items-center justify-center rounded-lg text-muted outline-none transition-colors hover:bg-foreground/6 hover:text-foreground focus-visible:focus-ring disabled:pointer-events-none"
    >
      {#if visible}
        <EyeOff class="size-4" />
      {:else}
        <Eye class="size-4" />
      {/if}
    </button>
  {/snippet}
</Input>
