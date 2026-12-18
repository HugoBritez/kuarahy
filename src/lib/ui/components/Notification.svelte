<script lang="ts" module>
  import type { Component } from "svelte";

  export type NotificationStatus = "information" | "success" | "warning" | "error";
  export type NotificationAction = {
    label: string;
    variant?: "primary" | "secondary" | "danger";
    onClick?: () => void;
  };
  export type NotificationAvatar = {
    src?: string;
    /** Texto alternativo; también se usan sus iniciales si no hay foto. */
    alt: string;
    presence?: "online" | "busy" | "offline";
  };
</script>

<script lang="ts">
  import type { HTMLAttributes } from "svelte/elements";
  import { Info, CircleCheck, TriangleAlert, CircleX, X } from "@lucide/svelte";
  import Button from "./Button.svelte";
  import { cn } from "../utils.js";

  type Props = Omit<HTMLAttributes<HTMLDivElement>, "title"> & {
    status?: NotificationStatus;
    /** "floating" para toasts/avisos destacados; "inline" para alertas compactas dentro de formularios o secciones. */
    variant?: "floating" | "inline";
    title: string;
    description?: string;
    timestamp?: string;
    /** Reemplaza el ícono del estado, manteniendo sus colores. */
    icon?: Component;
    avatar?: NotificationAvatar;
    actions?: NotificationAction[];
    onDismiss?: () => void;
  };

  let {
    status = "information",
    variant = "floating",
    title,
    description,
    timestamp,
    icon,
    avatar,
    actions,
    onDismiss,
    class: className,
    ...rest
  }: Props = $props();

  const icons = { information: Info, success: CircleCheck, warning: TriangleAlert, error: CircleX };
  const tones = {
    information: "bg-accent-soft text-accent-soft-foreground",
    success: "bg-success-soft text-success-soft-foreground",
    warning: "bg-warning-soft text-warning-soft-foreground",
    error: "bg-danger-soft text-danger-soft-foreground",
  };
  const inlineTones = {
    information: "border-accent/20 bg-accent-soft text-accent-soft-foreground",
    success: "border-success/20 bg-success-soft text-success-soft-foreground",
    warning: "border-warning/25 bg-warning-soft text-warning-soft-foreground",
    error: "border-danger/20 bg-danger-soft text-danger-soft-foreground",
  };
  const presence = { online: "bg-success", busy: "bg-danger", offline: "bg-muted" };

  const Icon = $derived(icon ?? icons[status]);
  const initials = $derived(
    avatar?.alt
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase(),
  );
</script>

{#if variant === "inline"}
  <div
    role={status === "error" ? "alert" : "status"}
    class={cn(
      "animate-enter relative flex w-full items-start gap-2.5 rounded-field border px-3.5 py-2.5 text-sm [--enter-distance:-4px]",
      inlineTones[status],
      onDismiss && "pe-9",
      className,
    )}
    {...rest}
  >
    <Icon class="mt-0.5 size-4 shrink-0" />
    <div class="flex min-w-0 flex-1 flex-col gap-0.5">
      <p class="font-medium leading-snug">{title}</p>
      {#if description}<p class="text-xs opacity-85">{description}</p>{/if}
      {#if actions?.length}
        <div class="mt-1.5 flex flex-wrap gap-2">
          {#each actions as action (action.label)}
            <Button size="sm" variant={action.variant ?? "secondary"} onclick={action.onClick}>{action.label}</Button>
          {/each}
        </div>
      {/if}
    </div>
    {#if onDismiss}
      <button
        type="button"
        aria-label="Cerrar"
        class="press focus-visible:focus-ring absolute top-2 right-2 flex size-6 items-center justify-center rounded-lg opacity-70 transition-opacity hover:opacity-100"
        onclick={onDismiss}
      >
        <X class="size-3.5" />
      </button>
    {/if}
  </div>
{:else}
  <div
    role={status === "error" ? "alert" : "status"}
    class={cn(
      "relative flex w-full items-start gap-3 rounded-panel border border-border bg-overlay p-4 shadow-overlay",
      onDismiss && "pe-11",
      className,
    )}
    {...rest}
  >
    {#if avatar}
      <span class="relative size-10 shrink-0">
        {#if avatar.src}
          <img src={avatar.src} alt={avatar.alt} class="size-10 rounded-full object-cover" />
        {:else}
          <span class="flex size-10 items-center justify-center rounded-full bg-accent-soft text-sm font-semibold text-accent-soft-foreground">
            {initials}
          </span>
        {/if}
        {#if avatar.presence}
          <span class={cn("absolute right-0 bottom-0 size-3 rounded-full ring-2 ring-overlay", presence[avatar.presence])}></span>
        {/if}
      </span>
    {:else}
      <span class={cn("flex size-10 shrink-0 items-center justify-center rounded-full", tones[status])}>
        <Icon class="size-5" />
      </span>
    {/if}

    <div class="flex min-w-0 flex-1 flex-col gap-1 pt-0.5">
      <div class="flex flex-wrap items-baseline gap-x-2">
        <p class="text-sm font-medium text-foreground">{title}</p>
        {#if timestamp}<span class="text-xs text-muted">{timestamp}</span>{/if}
      </div>
      {#if description}<p class="text-sm text-muted">{description}</p>{/if}
      {#if actions?.length}
        <div class="mt-2 flex flex-wrap gap-2">
          {#each actions as action (action.label)}
            <Button size="sm" variant={action.variant ?? "secondary"} onclick={action.onClick}>{action.label}</Button>
          {/each}
        </div>
      {/if}
    </div>

    {#if onDismiss}
      <button
        type="button"
        aria-label="Cerrar"
        class="press focus-visible:focus-ring absolute top-3 right-3 flex size-7 items-center justify-center rounded-full bg-default-soft text-muted transition-colors hover:text-foreground"
        onclick={onDismiss}
      >
        <X class="size-3.5" />
      </button>
    {/if}
  </div>
{/if}
