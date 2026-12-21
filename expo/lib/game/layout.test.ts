import { expect, test } from "bun:test";

import { computeLayout, pressed, type ButtonId } from "./layout";

const none = { top: 0, bottom: 0, left: 0, right: 0 };
const mid = (r: { x: number; y: number; w: number; h: number }) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

for (const [name, W, H] of [["sideways phone", 844, 390], ["upright phone", 390, 844], ["small sideways phone", 667, 340]] as const) {
  test(`${name}: every control answers its own touch, several at once`, () => {
    const L = computeLayout(W, H, none);
    for (const id of ["left", "right", "jump", "fire", "grenade", "pause"] as ButtonId[]) {
      const hit = pressed(L, [mid(L.btn[id])]);
      expect(hit[id]).toBe(true);
      expect(Object.values(hit).filter(Boolean).length).toBe(1);
      expect(L.btn[id].w).toBeGreaterThanOrEqual(44);
      expect(L.btn[id].x).toBeGreaterThanOrEqual(0);
      expect(L.btn[id].x + L.btn[id].w).toBeLessThanOrEqual(W);
      expect(L.btn[id].y + L.btn[id].h).toBeLessThanOrEqual(H);
    }
    const combo = pressed(L, [mid(L.btn.right), mid(L.btn.fire), mid(L.btn.jump)]);
    expect([combo.right, combo.fire, combo.jump, combo.left]).toEqual([true, true, true, false]);
    expect(L.viewW).toBeGreaterThanOrEqual(239.9);
  });
}
