/**
 * Escala de espaciado (base 4px). Todo el layout usa estos pasos:
 * xs 4 · sm 8 · md 12 · lg 16 · xl 24 · 2xl 32 · 3xl 48.
 * Regla práctica: dentro de un grupo sm/md, entre grupos lg/xl, entre secciones 2xl.
 */
export type Space = "none" | "xs" | "sm" | "md" | "lg" | "xl" | "2xl" | "3xl";

export const gap: Record<Space, string> = {
  none: "gap-0",
  xs: "gap-1",
  sm: "gap-2",
  md: "gap-3",
  lg: "gap-4",
  xl: "gap-6",
  "2xl": "gap-8",
  "3xl": "gap-12",
};

export type Align = "start" | "center" | "end" | "stretch" | "baseline";
export const align: Record<Align, string> = {
  start: "items-start",
  center: "items-center",
  end: "items-end",
  stretch: "items-stretch",
  baseline: "items-baseline",
};

export type Justify = "start" | "center" | "end" | "between";
export const justify: Record<Justify, string> = {
  start: "justify-start",
  center: "justify-center",
  end: "justify-end",
  between: "justify-between",
};
