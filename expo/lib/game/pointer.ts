import type { Point } from "./layout";

/** On a phone the game reads touches from its own view; the web twin of this file follows the mouse too. */
export function subscribePointers(_onChange: (points: Point[]) => void): () => void {
  return () => {};
}
