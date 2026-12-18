import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Los tamaños propios (text-title, text-body…) son tamaños, no colores.
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: ["display", "title", "heading", "subheading", "body", "caption", "overline"] }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Clases compartidas: campos, paneles flotantes e ítems de lista. */
export const fieldClass =
  "h-11 w-full rounded-field bg-field px-3.5 text-base text-field-foreground outline-none transition-[background-color,box-shadow] duration-200 placeholder:text-field-placeholder sm:h-10 sm:text-sm " +
  "hover:bg-field-hover focus:bg-field-focus focus:ring-2 focus:ring-accent/35 focus-within:bg-field-focus focus-within:ring-2 focus-within:ring-accent/35 data-[state=open]:bg-field-focus data-[state=open]:ring-2 data-[state=open]:ring-accent/35 " +
  "disabled:pointer-events-none disabled:bg-field-disabled disabled:text-muted/70 disabled:placeholder:text-muted/50 data-disabled:pointer-events-none data-disabled:bg-field-disabled data-disabled:text-muted/70 " +
  "aria-invalid:bg-danger-soft aria-invalid:hover:bg-danger-soft-hover aria-invalid:focus:ring-danger/40 aria-invalid:focus-within:ring-danger/40";

/** Color de los íconos dentro de un campo: gris, rojo si es inválido. Los botones internos siguen siendo clickeables. */
export const fieldIconClass =
  "pointer-events-none text-muted group-has-[[aria-invalid=true]]:text-danger group-has-disabled:text-muted/50 [&_svg]:size-4.5 sm:[&_svg]:size-4 [&_button]:pointer-events-auto [&_a]:pointer-events-auto";

export const overlayClass =
  "z-50 rounded-2xl bg-overlay text-sm text-foreground shadow-overlay outline-none " +
  "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=open]:blur-in data-[state=open]:duration-200 data-[state=open]:ease-(--ease-out-expo) " +
  "data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=closed]:duration-120 " +
  "data-[side=bottom]:slide-in-from-top-1 data-[side=top]:slide-in-from-bottom-1 data-[side=left]:slide-in-from-right-1 data-[side=right]:slide-in-from-left-1 " +
  "origin-(--bits-floating-transform-origin)";

export const itemClass =
  "relative flex min-h-9 w-full cursor-pointer items-center gap-3 rounded-control px-2 py-1.5 text-sm outline-none select-none transition-colors duration-100 " +
  "data-highlighted:bg-default data-disabled:pointer-events-none data-disabled:opacity-50";
