<script lang="ts">
  import { RadioGroup } from "bits-ui";
  import { cn } from "../utils.js";
  import type { RadioOption } from "../types.js";


  type Props = Omit<RadioGroup.RootProps, "children" | "child"> & { options: RadioOption[] };

  const uid = $props.id();
  let { value = $bindable(""), options, class: className, ...rest }: Props = $props();
</script>

<RadioGroup.Root bind:value class={cn("flex flex-col gap-3", className)} {...rest}>
  {#each options as option (option.value)}
    {@const id = `${uid}-${option.value}`}
    <div class="flex items-start gap-3">
      <RadioGroup.Item
        {id}
        value={option.value}
        disabled={option.disabled}
        class="press peer mt-0.5 inline-flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-full border border-field-border bg-control shadow-field outline-none transition-[border-width,border-color] duration-200 focus-visible:focus-ring disabled:pointer-events-none disabled:opacity-50 data-[state=checked]:border-[5px] data-[state=checked]:border-accent data-[state=checked]:bg-white"
      />
      <div class="flex flex-col gap-0.5 peer-disabled:opacity-50">
        <label for={id} class="cursor-pointer text-sm leading-5 font-medium select-none">{option.label}</label>
        {#if option.description}<p class="text-xs text-muted">{option.description}</p>{/if}
      </div>
    </div>
  {/each}
</RadioGroup.Root>
