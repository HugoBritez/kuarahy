/**
 * Arrastre con el dedo para hojas y pantallas: sigue el puntero en un eje y,
 * al soltar, entrega cuánto se movió y a qué velocidad (px/ms) para decidir
 * si se cierra o vuelve a su lugar.
 */
export type DragOptions = {
  axis: "x" | "y";
  /** Decide si este toque puede arrancar un arrastre (zona, scroll arriba, etc.). */
  canStart?: (e: PointerEvent, delta: number) => boolean;
  onMove: (delta: number) => void;
  onEnd: (delta: number, velocity: number) => void;
};

const INTERACTIVE = "input, textarea, select, [contenteditable], [data-no-drag]";

export function drag(node: HTMLElement, options: DragOptions) {
  let opts = options;
  let start: { x: number; y: number; t: number } | null = null;
  let active = false;
  let last = { d: 0, t: 0 };
  let speed = 0;

  const along = (e: PointerEvent) => (opts.axis === "y" ? e.clientY - start!.y : e.clientX - start!.x);
  const across = (e: PointerEvent) => (opts.axis === "y" ? e.clientX - start!.x : e.clientY - start!.y);

  function down(e: PointerEvent) {
    if (e.button !== 0 || (e.target as Element).closest(INTERACTIVE)) return;
    start = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    active = false;
    last = { d: 0, t: e.timeStamp };
    speed = 0;
  }

  function move(e: PointerEvent) {
    if (!start) return;
    const d = along(e);
    if (!active) {
      // Arranca solo si el gesto va claramente en este eje.
      if (Math.abs(d) < 6 || Math.abs(d) < Math.abs(across(e))) {
        if (Math.abs(across(e)) > 10) start = null;
        return;
      }
      if (opts.canStart && !opts.canStart(e, d)) {
        start = null;
        return;
      }
      active = true;
      try {
        node.setPointerCapture(e.pointerId);
      } catch {
        // Puntero sintético o ya liberado: se sigue sin captura.
      }
    }
    e.preventDefault();
    const dt = e.timeStamp - last.t;
    if (dt > 0) speed = 0.8 * ((d - last.d) / dt) + 0.2 * speed;
    last = { d, t: e.timeStamp };
    opts.onMove(d);
  }

  function up(e: PointerEvent) {
    if (start && active) {
      // Un clic justo después de arrastrar no debe activar nada.
      const swallow = (c: Event) => c.stopPropagation();
      node.addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => node.removeEventListener("click", swallow, { capture: true }), 60);
      opts.onEnd(along(e), e.timeStamp - last.t > 80 ? 0 : speed);
    }
    start = null;
    active = false;
  }

  node.addEventListener("pointerdown", down);
  node.addEventListener("pointermove", move);
  node.addEventListener("pointerup", up);
  node.addEventListener("pointercancel", up);

  return {
    update(next: DragOptions) {
      opts = next;
    },
    destroy() {
      node.removeEventListener("pointerdown", down);
      node.removeEventListener("pointermove", move);
      node.removeEventListener("pointerup", up);
      node.removeEventListener("pointercancel", up);
    },
  };
}

/** Resistencia al tirar más allá del límite (como en iOS). */
export const rubber = (d: number) => Math.sign(d) * Math.pow(Math.abs(d), 0.7);

export const SHEET_EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
