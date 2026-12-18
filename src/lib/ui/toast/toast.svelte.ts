import type { Component } from "svelte";
import type {
  NotificationAction,
  NotificationAvatar,
  NotificationStatus,
} from "../components/Notification.svelte";

export type ToastOptions = {
  title: string;
  description?: string;
  status?: NotificationStatus;
  timestamp?: string;
  icon?: Component;
  avatar?: NotificationAvatar;
  actions?: NotificationAction[];
  /** Milisegundos hasta cerrarse solo. 0 = queda hasta que la cierren. Por defecto 5000. */
  duration?: number;
};

export type ToastItem = ToastOptions & { id: number; duration: number };

let nextId = 1;
export const toasts = $state<ToastItem[]>([]);

export function dismissToast(id: number) {
  const i = toasts.findIndex((t) => t.id === id);
  if (i !== -1) toasts.splice(i, 1);
}

function show(options: ToastOptions) {
  const id = nextId++;
  // Las acciones cierran el aviso después de correr.
  const actions = options.actions?.map((a) => ({
    ...a,
    onClick: () => {
      a.onClick?.();
      dismissToast(id);
    },
  }));
  toasts.push({ ...options, actions, id, duration: options.duration ?? 5000 });
  return id;
}

type Shortcut = (title: string, options?: Omit<ToastOptions, "title" | "status">) => number;
const by =
  (status: NotificationStatus): Shortcut =>
  (title, options) =>
    show({ ...options, title, status });

/** `toast({...})`, o los atajos `toast.success("Guardado")`, `toast.error(...)`, etc. */
export const toast = Object.assign(show, {
  info: by("information"),
  success: by("success"),
  warning: by("warning"),
  error: by("error"),
  dismiss: dismissToast,
});
