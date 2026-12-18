<script lang="ts">
  import { Tabs } from "bits-ui";
  import { cn } from "../utils.js";

  let { class: className, children, ...rest }: Tabs.ContentProps = $props();
</script>

<Tabs.Content class={cn("animate-enter outline-none [--enter-distance:4px]", className)} {...rest}>
  {@render children?.()}
</Tabs.Content>
