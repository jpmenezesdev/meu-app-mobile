const USED = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "Space", "KeyZ", "KeyX", "KeyP", "Escape", "Enter"]);

/** Computer controls: arrows to move, space to jump, Z to shoot, X for grenades, P or Esc to pause. */
export function subscribeKeys(onKey: (code: string, down: boolean) => void): () => void {
  const handler = (down: boolean) => (e: KeyboardEvent) => {
    if (!USED.has(e.code)) return;
    e.preventDefault();
    if (!e.repeat) onKey(e.code, down);
  };
  const down = handler(true);
  const up = handler(false);
  window.addEventListener("keydown", down);
  window.addEventListener("keyup", up);
  return () => {
    window.removeEventListener("keydown", down);
    window.removeEventListener("keyup", up);
  };
}
