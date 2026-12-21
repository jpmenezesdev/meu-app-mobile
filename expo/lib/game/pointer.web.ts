import type { Point } from "./layout";

/** Every finger or mouse button held down in the browser window, in window coordinates. */
export function subscribePointers(onChange: (points: Point[]) => void): () => void {
  const active = new Map<number, Point>();
  const emit = () => onChange([...active.values()]);
  const down = (e: PointerEvent) => {
    active.set(e.pointerId, { x: e.clientX, y: e.clientY });
    emit();
  };
  const move = (e: PointerEvent) => {
    if (!active.has(e.pointerId)) return;
    active.set(e.pointerId, { x: e.clientX, y: e.clientY });
    emit();
  };
  const up = (e: PointerEvent) => {
    active.delete(e.pointerId);
    emit();
  };
  const clear = () => {
    active.clear();
    emit();
  };
  const menu = (e: Event) => e.preventDefault();
  const body = document.body.style;
  const before = { touchAction: body.touchAction, userSelect: body.userSelect };
  body.touchAction = "none";
  body.userSelect = "none";
  window.addEventListener("pointerdown", down);
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
  window.addEventListener("blur", clear);
  window.addEventListener("contextmenu", menu);
  return () => {
    body.touchAction = before.touchAction;
    body.userSelect = before.userSelect;
    window.removeEventListener("pointerdown", down);
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", up);
    window.removeEventListener("blur", clear);
    window.removeEventListener("contextmenu", menu);
  };
}
