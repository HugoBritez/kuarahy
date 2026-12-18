<script lang="ts">
  import { Label } from "bits-ui";
  import { cn } from "../utils.js";

  let { class: className, required = false, children, ...rest }: Label.RootProps & { required?: boolean } = $props();
</script>

<Label.Root
  class={cn("text-sm font-medium text-foreground", required && "after:ms-0.5 after:text-danger after:content-['*']", className)}
  {...rest}
>
  {@render children?.()}
</Label.Root>
