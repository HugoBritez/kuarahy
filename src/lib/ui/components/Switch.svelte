<script lang="ts">
  import { Switch } from "bits-ui";
  import { cn } from "../utils.js";

  type Props = Omit<Switch.RootProps, "children" | "child"> & {
    label?: string;
    description?: string;
    size?: "sm" | "md" | "lg";
  };

  const uid = $props.id();
  let { checked = $bindable(false), label, description, size = "md", id = uid, class: className, ...rest }: Props =
    $props();

  const track = { sm: "h-4 w-8", md: "h-5 w-10", lg: "h-6 w-12" };
  const thumb = {
    sm: "size-3 data-[state=checked]:translate-x-4",
    md: "size-4 data-[state=checked]:translate-x-5",
    lg: "size-5 data-[state=checked]:translate-x-6",
  };
</script>

<div class={cn("flex items-start gap-3", className)}>
  <Switch.Root
    {id}
    bind:checked
    class={cn(
      "group peer inline-flex shrink-0 cursor-pointer items-center rounded-full bg-surface-tertiary px-0.5 shadow-[inset_0_1px_2px_rgb(18_18_18/0.08)] outline-none transition-colors duration-300 focus-visible:focus-ring disabled:pointer-events-none disabled:opacity-50 data-[state=checked]:bg-accent",
      track[size],
    )}
    {...rest}
  >
    <Switch.Thumb
      class={cn("pointer-events-none block rounded-full bg-white shadow-[0_1px_3px_rgb(18_18_18/0.25)] transition-[transform,width] duration-300 ease-(--ease-out-expo) group-active:scale-x-110", thumb[size])}
    />
  </Switch.Root>
  {#if label || description}
    <div class="flex flex-col gap-0.5 peer-disabled:opacity-50">
      {#if label}<label for={id} class="cursor-pointer text-sm leading-5 font-medium select-none">{label}</label>{/if}
      {#if description}<p class="text-xs text-muted">{description}</p>{/if}
    </div>
  {/if}
</div>
