<script lang="ts">
  import { Separator } from "bits-ui";
  import { cn } from "../utils.js";

  let { class: className, orientation = "horizontal", ...rest }: Separator.RootProps = $props();
</script>

<Separator.Root
  {orientation}
  class={cn("shrink-0 rounded-sm bg-separator", orientation === "vertical" ? "min-h-2 w-px self-stretch" : "h-px w-full", className)}
  {...rest}
/>
