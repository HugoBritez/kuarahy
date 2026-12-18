import type { Component } from "svelte";

export type RadioOption = { value: string; label: string; description?: string; disabled?: boolean };

export type TabItem = {
  value: string;
  label: string;
  disabled?: boolean;
  /** Ícono de @lucide/svelte u otro componente, antes del texto. */
  icon?: import("svelte").Component<{ class?: string }>;
  /** Contador al final, como en "Ventas 32". */
  count?: number | string;
};

export type ListItem = { value: string; label: string; description?: string; disabled?: boolean };

export type MenuEntry =
  | {
      label: string;
      icon?: Component;
      onSelect?: () => void;
      href?: string;
      danger?: boolean;
      disabled?: boolean;
      shortcut?: string;
    }
  | "separator";
