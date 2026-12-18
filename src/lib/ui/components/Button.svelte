<script lang="ts" module>
  import { tv, type VariantProps } from "tailwind-variants";

  export const buttonVariants = tv({
    base:
      "press relative isolate inline-flex w-fit shrink-0 origin-center transform-gpu cursor-pointer items-center justify-center gap-1.5 rounded-control border border-transparent text-sm font-medium whitespace-nowrap outline-none select-none " +
      "focus-visible:focus-ring disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 " +
      "[&_svg]:pointer-events-none [&_svg]:size-5 [&_svg]:shrink-0 sm:[&_svg]:size-4",
    variants: {
      variant: {
        primary:
          "bg-accent text-accent-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_1px_2px_rgb(18_18_18/0.12)] hover:bg-accent-hover",
        secondary: "border-field-border bg-control text-foreground shadow-field hover:bg-control-hover",
        tertiary: "bg-default text-default-foreground hover:bg-default-hover",
        outline: "border-field-border text-foreground hover:bg-default/60",
        ghost: "text-default-foreground hover:bg-default",
        danger: "bg-danger text-danger-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.18)] hover:bg-danger-hover",
        "danger-soft": "bg-danger-soft text-danger-soft-foreground hover:bg-danger-soft-hover",
      },
      size: {
        sm: "h-9 px-2.5 md:h-8 [&_svg]:size-4",
        md: "h-10 px-3.5 md:h-9",
        lg: "h-12 px-5 text-base md:h-11",
      },
      iconOnly: { true: "px-0" },
      fullWidth: { true: "w-full" },
    },
    compoundVariants: [
      { iconOnly: true, size: "sm", class: "w-9 md:w-8" },
      { iconOnly: true, size: "md", class: "w-10 md:w-9" },
      { iconOnly: true, size: "lg", class: "w-11 md:w-10" },
    ],
    defaultVariants: { variant: "primary", size: "md" },
  });

  export type ButtonVariant = VariantProps<typeof buttonVariants>["variant"];
  export type ButtonSize = VariantProps<typeof buttonVariants>["size"];
</script>

<script lang="ts">
  import type { HTMLAnchorAttributes, HTMLButtonAttributes } from "svelte/elements";
  import Spinner from "./Spinner.svelte";

  type Props = (HTMLButtonAttributes & HTMLAnchorAttributes) & {
    variant?: ButtonVariant;
    size?: ButtonSize;
    iconOnly?: boolean;
    fullWidth?: boolean;
    /** Muestra un spinner y bloquea el botón mientras corre la acción. */
    pending?: boolean;
    ref?: HTMLElement | null;
  };

  let {
    variant,
    size,
    iconOnly = false,
    fullWidth = false,
    pending = false,
    disabled,
    href,
    type = "button",
    class: className,
    ref = $bindable(null),
    children,
    ...rest
  }: Props = $props();

  const classes = $derived(buttonVariants({ variant, size, iconOnly, fullWidth, class: className as string }));
</script>

{#if href}
  <a bind:this={ref} {href} class={classes} aria-disabled={disabled || pending || undefined} {...rest}>
    {@render children?.()}
  </a>
{:else}
  <button
    bind:this={ref}
    {type}
    class={classes}
    disabled={disabled || pending}
    aria-busy={pending || undefined}
    {...rest}
  >
    {#if pending}<Spinner class="size-4" />{/if}
    {@render children?.()}
  </button>
{/if}
