/** Phones have no keyboard to listen to; the web twin of this file does. */
export function subscribeKeys(_onKey: (code: string, down: boolean) => void): () => void {
  return () => {};
}
