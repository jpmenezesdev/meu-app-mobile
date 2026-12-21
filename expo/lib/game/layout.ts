/** Where the scene and the touch controls sit on the screen, sideways or upright. Pure maths. */
import { BASE_H } from "./engine";

export type Rect = { x: number; y: number; w: number; h: number };
export type ButtonId = "left" | "right" | "jump" | "fire" | "grenade" | "pause";
export type Insets = { top: number; bottom: number; left: number; right: number };
export type Layout = {
  W: number;
  H: number;
  portrait: boolean;
  scene: Rect;
  /** Points per world pixel. */
  s: number;
  viewW: number;
  viewH: number;
  hud: { l: number; t: number; r: number };
  btn: Record<ButtonId, Rect>;
  pad: Rect;
};
export type Point = { x: number; y: number };
export type Pressed = Record<ButtonId, boolean>;

const MIN_VIEW_W = 240;

export function computeLayout(W: number, H: number, ins: Insets): Layout {
  const portrait = H > W;
  const scene: Rect = portrait ? { x: 0, y: ins.top, w: W, h: Math.round(Math.min(W * 0.8, H * 0.42)) } : { x: 0, y: 0, w: W, h: H };
  const s = Math.max(0.5, Math.min(scene.h / BASE_H, scene.w / MIN_VIEW_W));
  const sq = (x: number, y: number, size: number): Rect => ({ x, y, w: size, h: size });
  let btn: Record<ButtonId, Rect>;
  if (portrait) {
    const top = scene.y + scene.h;
    const cy = top + (H - ins.bottom - top) / 2;
    const fire = sq(W - 20 - 84, cy - 30, 84);
    btn = {
      left: sq(20, cy - 10, 72),
      right: sq(20 + 72 + 12, cy - 10, 72),
      fire,
      jump: sq(fire.x - 72 - 10, cy + 24, 72),
      grenade: sq(fire.x + 14, fire.y - 60 - 14, 60),
      pause: sq(W - 12 - 44, scene.y + 8, 44),
    };
  } else {
    const small = H < 360;
    const b = small ? 56 : 64;
    const f = small ? 66 : 76;
    const bottom = H - Math.max(ins.bottom, 12) - 8;
    const fire = sq(W - ins.right - 20 - f, bottom - f, f);
    btn = {
      left: sq(ins.left + 20, bottom - b, b),
      right: sq(ins.left + 20 + b + 14, bottom - b, b),
      fire,
      jump: sq(fire.x - b - 16, bottom - b + 4, b),
      grenade: sq(fire.x + 12, fire.y - 54 - 12, 54),
      pause: sq(W - ins.right - 12 - 44, ins.top + 8, 44),
    };
  }
  const pad: Rect = { x: btn.left.x - 18, y: btn.left.y - 22, w: btn.right.x + btn.right.w - btn.left.x + 36, h: btn.left.h + 44 };
  return {
    W, H, portrait, scene, s, viewW: scene.w / s, viewH: scene.h / s,
    hud: { l: (portrait ? 10 : ins.left + 12) / s, t: ((portrait ? 0 : ins.top) + 10) / s, r: ((portrait ? 0 : ins.right) + 12 + 44 + 8) / s },
    btn, pad,
  };
}

/** Which controls the fingers on the screen are holding. Sliding across the pad switches direction. */
export function pressed(L: Layout, points: Point[]): Pressed {
  const out: Pressed = { left: false, right: false, jump: false, fire: false, grenade: false, pause: false };
  for (const p of points) {
    if (p.x >= L.pad.x && p.x <= L.pad.x + L.pad.w && p.y >= L.pad.y && p.y <= L.pad.y + L.pad.h) {
      if (p.x < L.pad.x + L.pad.w / 2) out.left = true;
      else out.right = true;
      continue;
    }
    let best: ButtonId | null = null;
    let bestD = Infinity;
    for (const id of ["fire", "jump", "grenade", "pause"] as const) {
      const r = L.btn[id];
      const d = Math.hypot(p.x - (r.x + r.w / 2), p.y - (r.y + r.h / 2)) - r.w / 2;
      if (d < 10 && d < bestD) {
        best = id;
        bestD = d;
      }
    }
    if (best) out[best] = true;
  }
  return out;
}
