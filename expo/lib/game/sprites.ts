/**
 * Every picture in the game, authored here as pixel art: characters, vehicles, props, effects and the jungle
 * backdrops. Pure data and maths (no react-native), so it also runs in tests and build scripts.
 */
export type Frame = { x: number; y: number; w: number; h: number };

const OUT = 0x14161f;
const SKIN = 0xe8b07a;
const SKIN_S = 0xc4855a;
const GUN = 0x30343f;
const GUN_L = 0x6a7284;
const WOOD = 0x8a5a30;
const WOOD_S = 0x5f3c1f;
const PALE = 0xf3f0d8;

/** Colors of each mission's scenery: sky bands, ground, bushes and the three backdrop layers. */
export type Theme = {
  sky: number[]; haze: number; top: number; topL: number; topD: number; dirt: number; dirtD: number; dirtL: number;
  bush: number; bushL: number; bushHi: number; bushOut: number; far: [number, number]; mid: [number, number, number]; near: [number, number, number];
};
export const THEMES: Theme[] = [
  { sky: [0x86c9bd, 0x9dd6bf, 0xb6e2c0, 0xcdebc2], haze: 0xdff2c8, top: 0x4f9a3a, topL: 0x8fd65a, topD: 0x2e6b2c, dirt: 0x6b4a2f, dirtD: 0x55381f, dirtL: 0x86633f, bush: 0x2e7a3a, bushL: 0x4f9a3a, bushHi: 0x8fd65a, bushOut: 0x163d24, far: [0x8fc4ae, 0x69a88f], mid: [0x3c8163, 0x4c9672, 0x2f6650], near: [0x1d5237, 0x2a6b45, 0x1a3527] },
  { sky: [0xf2a65a, 0xf6bd73, 0xf9d391, 0xfbe5b3], haze: 0xfdf0cf, top: 0xe3c27a, topL: 0xf5e0a0, topD: 0xb58a48, dirt: 0xc49a58, dirtD: 0xa67c40, dirtL: 0xd9b470, bush: 0x8a7a34, bushL: 0xa8963e, bushHi: 0xd2c46a, bushOut: 0x4a3e1c, far: [0xe9b98a, 0xd99a68], mid: [0xc27a4a, 0xd89060, 0x9c5c38], near: [0x7a4a2c, 0x96603a, 0x5a3420] },
  { sky: [0x6fa3d4, 0x8fbbe0, 0xb0d2ea, 0xd0e6f2], haze: 0xe8f3f8, top: 0xf2f6fa, topL: 0xffffff, topD: 0xb4c6d8, dirt: 0x6e7c90, dirtD: 0x56627a, dirtL: 0x8a98aa, bush: 0x2f5f58, bushL: 0x3f7a6c, bushHi: 0xf2f6fa, bushOut: 0x1a3338, far: [0xc4d8e8, 0x9ab8d2], mid: [0x5a86a0, 0xe8f0f6, 0x44687e], near: [0x27485a, 0xdce8f0, 0x1a3240] },
  { sky: [0x3a2a4a, 0x5a3450, 0x8a4450, 0xc0604a], haze: 0xe89a5a, top: 0x7a7f8a, topL: 0xa9b0ba, topD: 0x454952, dirt: 0x3a3d48, dirtD: 0x2a2c35, dirtL: 0x50545f, bush: 0x4a4038, bushL: 0x6a5a48, bushHi: 0xc8402e, bushOut: 0x1c1a1c, far: [0x6a3c50, 0x4c2c44], mid: [0x35263a, 0xffc060, 0x2a1e30], near: [0x1c1622, 0xff9a1f, 0x120e18] },
];

export class Bmp {
  d: Uint8Array;
  constructor(
    public w: number,
    public h: number,
  ) {
    this.d = new Uint8Array(w * h * 4);
  }
  px(x: number, y: number, c: number, a = 255) {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4;
    this.d[i] = (c >> 16) & 255;
    this.d[i + 1] = (c >> 8) & 255;
    this.d[i + 2] = c & 255;
    this.d[i + 3] = a;
  }
  a(x: number, y: number) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0;
    return this.d[(y * this.w + x) * 4 + 3];
  }
  rect(x: number, y: number, w: number, h: number, c: number, a = 255) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c, a);
  }
  disc(cx: number, cy: number, r: number, c: number, a = 255) {
    for (let j = -r; j <= r; j++)
      for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + r * 0.6) this.px(cx + i, cy + j, c, a);
  }
  line(x0: number, y0: number, x1: number, y1: number, c: number) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) this.px(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), c);
  }
  outline(c = OUT) {
    const src = this.d.slice();
    const al = (x: number, y: number) => (x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : src[(y * this.w + x) * 4 + 3]);
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++)
        if (!al(x, y) && (al(x - 1, y) || al(x + 1, y) || al(x, y - 1) || al(x, y + 1))) this.px(x, y, c);
    return this;
  }
  blit(s: Bmp, ox: number, oy: number) {
    for (let y = 0; y < s.h; y++)
      for (let x = 0; x < s.w; x++) {
        const i = (y * s.w + x) * 4;
        if (!s.d[i + 3]) continue;
        const X = ox + x;
        const Y = oy + y;
        if (X < 0 || Y < 0 || X >= this.w || Y >= this.h) continue;
        this.d.set(s.d.subarray(i, i + 4), (Y * this.w + X) * 4);
      }
  }
  rot90() {
    const o = new Bmp(this.h, this.w);
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const i = (y * this.w + x) * 4;
        o.d.set(this.d.subarray(i, i + 4), (x * o.w + (this.h - 1 - y)) * 4);
      }
    return o;
  }
  shade(k: number) {
    const o = new Bmp(this.w, this.h);
    o.d.set(this.d);
    for (let i = 0; i < o.d.length; i += 4) {
      o.d[i] = o.d[i] * k;
      o.d[i + 1] = o.d[i + 1] * k;
      o.d[i + 2] = o.d[i + 2] * k;
    }
    return o;
  }
}

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

type Pal = {
  kind: "hero" | "rifle" | "runner" | "gren";
  hat: number;
  hatS: number;
  shirt: number;
  shirtS: number;
  pants: number;
  pantsS: number;
  boot: number;
};
type Pose = { a: [number, number]; b: [number, number]; bob: number; lean: number; arm: "gun" | "up" | "knife" | "none"; tail: number };

const HERO: Pal = { kind: "hero", hat: 0x3a2a20, hatS: 0xe0402f, shirt: 0x3d86b8, shirtS: 0x2a5d86, pants: 0xd8c28a, pantsS: 0xa88f58, boot: 0x3b2b22 };
const RIFLE: Pal = { kind: "rifle", hat: 0x5d6b3a, hatS: 0x3f4a26, shirt: 0xc79a52, shirtS: 0x94692f, pants: 0x8a6238, pantsS: 0x644524, boot: 0x2c2420 };
const GREN: Pal = { kind: "gren", hat: 0x2f4f5f, hatS: 0xf2c94c, shirt: 0x3f6f5a, shirtS: 0x2a4d3f, pants: 0x3a3f4a, pantsS: 0x2a2d36, boot: 0x1c1a1c };
const RUNNER: Pal = { kind: "runner", hat: 0xb5302c, hatS: 0x7d1f1f, shirt: 0x8d4763, shirtS: 0x5e2c42, pants: 0x4a4a5e, pantsS: 0x33333f, boot: 0x24201f };

function soldier(p: Pal, s: Pose) {
  const g = new Bmp(24, 26);
  const ox = s.lean;
  const oy = s.bob;
  // legs
  g.rect(8, 15, 7, 2, p.pantsS);
  const leg = (x: number, lift: number, c: number) => {
    g.rect(x, 16, 3, 7 - lift, c);
    g.rect(x, 23 - lift, 4, 2, p.boot);
  };
  leg(8 + s.a[0], s.a[1], p.pantsS);
  leg(11 + s.b[0], s.b[1], p.pants);
  // torso
  g.rect(8 + ox, 9 + oy, 8, 7, p.shirt);
  g.rect(8 + ox, 9 + oy, 2, 7, p.shirtS);
  g.rect(12 + ox, 9 + oy, 1, 6, p.shirtS);
  g.rect(8 + ox, 15 + oy, 8, 1, p.boot);
  g.px(13 + ox, 15 + oy, 0xf2c94c);
  g.rect(11 + ox, 8 + oy, 3, 1, SKIN_S);
  // head
  g.rect(10 + ox, 5 + oy, 6, 3, SKIN);
  g.rect(9 + ox, 5 + oy, 1, 2, p.hat);
  g.px(14 + ox, 5 + oy, OUT);
  g.px(16 + ox, 6 + oy, SKIN);
  g.rect(12 + ox, 7 + oy, 4, 1, SKIN_S);
  if (p.kind === "hero") {
    g.rect(9 + ox, 2 + oy, 7, 2, p.hat);
    g.px(16 + ox, 3 + oy, p.hat);
    g.rect(9 + ox, 4 + oy, 7, 1, p.hatS);
    g.px(8 + ox, 4 + oy, p.hatS);
    g.px(7 + ox, 4 + oy + (s.tail ? 1 : 0), p.hatS);
    g.px(6 + ox, 5 + oy - (s.tail ? 0 : 2), p.hatS);
  } else if (p.kind === "rifle") {
    g.rect(9 + ox, 2 + oy, 7, 1, p.hat);
    g.rect(8 + ox, 3 + oy, 9, 1, p.hat);
    g.rect(8 + ox, 4 + oy, 10, 1, p.hatS);
    g.px(11 + ox, 2 + oy, 0x8a9a5c);
  } else if (p.kind === "gren") {
    g.rect(9 + ox, 1 + oy, 7, 1, p.hat);
    g.rect(8 + ox, 2 + oy, 9, 2, p.hat);
    g.rect(8 + ox, 4 + oy, 9, 1, p.hatS);
  } else {
    g.rect(10 + ox, 2 + oy, 5, 1, p.hat);
    g.rect(8 + ox, 3 + oy, 8, 2, p.hat);
    g.rect(8 + ox, 4 + oy, 3, 1, p.hatS);
  }
  // arms and weapon
  if (s.arm === "gun") {
    g.rect(11 + ox, 11 + oy, 2, 2, WOOD);
    g.rect(13 + ox, 11 + oy, 7, 2, GUN);
    g.rect(20 + ox, 11 + oy, 3, 1, GUN_L);
    g.rect(16 + ox, 13 + oy, 2, 2, GUN);
    g.rect(11 + ox, 10 + oy, 4, 1, p.shirt);
    g.rect(14 + ox, 12 + oy, 2, 1, SKIN);
  } else if (s.arm === "up") {
    g.rect(7 + ox, 7 + oy, 2, 4, p.shirtS);
    g.rect(6 + ox, 5 + oy, 2, 2, SKIN);
    g.rect(5 + ox, 3 + oy, 3, 2, 0x4f6b3a);
    g.rect(13 + ox, 13 + oy, 6, 2, GUN);
    g.rect(13 + ox, 12 + oy, 2, 1, SKIN);
  } else if (s.arm === "none") {
    g.rect(11 + ox, 10 + oy, 2, 5, p.shirtS);
    g.rect(11 + ox, 15 + oy, 2, 1, SKIN);
  } else {
    g.rect(12 + ox, 10 + oy, 4, 2, p.shirtS);
    g.rect(16 + ox, 10 + oy, 2, 2, SKIN);
    g.rect(18 + ox, 10 + oy, 4, 1, 0xdfe6ee);
    g.px(18 + ox, 11 + oy, 0x9aa3ad);
  }
  return g.outline();
}

const stand: Pose = { a: [0, 0], b: [0, 0], bob: 0, lean: 0, arm: "gun", tail: 0 };
const walk = (stride: number, lift: number, lean: number, arm: Pose["arm"]): Pose[] => [
  { a: [-stride, 0], b: [stride, 0], bob: 0, lean, arm, tail: 0 },
  { a: [0, lift], b: [0, 0], bob: -1, lean, arm, tail: 1 },
  { a: [stride, 0], b: [-stride, 0], bob: 0, lean, arm, tail: 0 },
  { a: [0, 0], b: [0, lift], bob: -1, lean, arm, tail: 1 },
];

function blob(g: Bmp, cx: number, cy: number, r: number, c: number, seed: number, rag: number, hole = 0) {
  const rnd = rng(seed);
  const edge: number[] = [];
  for (let i = 0; i < 24; i++) edge.push((rnd() - 0.5) * 2 * rag);
  for (let y = -r - rag; y <= r + rag; y++)
    for (let x = -r - rag; x <= r + rag; x++) {
      const d = Math.sqrt(x * x + y * y);
      const k = Math.floor(((Math.atan2(y, x) + Math.PI) / (2 * Math.PI)) * 24) % 24;
      if (d <= r + edge[k] && (!hole || rnd() > hole)) g.px(cx + x, cy + y, c);
    }
}

function explosion(i: number) {
  const g = new Bmp(34, 34);
  const c = 17;
  if (i === 0) {
    blob(g, c, c, 6, 0xffd34a, 1, 1);
    blob(g, c, c, 4, 0xffffff, 2, 0);
  } else if (i === 1) {
    blob(g, c, c, 10, 0xff9a1f, 3, 2);
    blob(g, c, c, 7, 0xffd34a, 4, 1);
    blob(g, c, c, 4, 0xffffff, 5, 0);
  } else if (i === 2) {
    blob(g, c, c, 14, 0xe2532a, 6, 2);
    blob(g, c, c, 10, 0xff9a1f, 7, 2);
    blob(g, c - 1, c - 1, 6, 0xffd34a, 8, 1);
    blob(g, c - 1, c - 2, 2, 0xffffff, 9, 0);
  } else if (i === 3) {
    blob(g, c, c, 15, 0x5a4a44, 10, 2);
    blob(g, c, c - 1, 11, 0xe2532a, 11, 3, 0.15);
    blob(g, c - 1, c - 2, 6, 0xff9a1f, 12, 2);
  } else if (i === 4) {
    blob(g, c, c - 1, 15, 0x4a4442, 13, 2, 0.12);
    blob(g, c - 2, c - 3, 8, 0x6e6660, 14, 2, 0.2);
    blob(g, c + 2, c + 2, 3, 0xe2532a, 15, 1, 0.3);
  } else {
    blob(g, c, c - 2, 14, 0x4a4442, 16, 3, 0.55);
    blob(g, c - 2, c - 5, 7, 0x6e6660, 17, 2, 0.5);
  }
  return g;
}

function jeep(f: number) {
  const g = new Bmp(50, 30);
  const body = 0x6f7d3c;
  const bodyS = 0x4d5a28;
  g.rect(3, 14, 44, 7, body);
  g.rect(3, 19, 44, 2, bodyS);
  g.rect(3, 12, 13, 2, body);
  g.rect(1, 18, 3, 2, 0x8a8f8a);
  g.rect(3, 14, 2, 2, 0xf2c94c);
  g.rect(16, 7, 1, 7, OUT);
  g.rect(13, 7, 3, 1, OUT);
  g.rect(27, 10, 20, 4, bodyS);
  g.rect(27, 10, 20, 1, body);
  // insignia
  g.px(39, 16, 0xd83a2e);
  g.rect(38, 17, 3, 1, 0xd83a2e);
  g.px(39, 18, 0xd83a2e);
  // gunner
  g.rect(34, 5, 7, 5, RIFLE.shirt);
  g.rect(34, 5, 2, 5, RIFLE.shirtS);
  g.rect(34, 2, 5, 3, SKIN);
  g.px(35, 3, OUT);
  g.rect(33, 0, 7, 2, RIFLE.hat);
  g.rect(32, 2, 8, 1, RIFLE.hatS);
  // mounted gun
  g.rect(30, 5, 2, 5, 0x8a8f8a);
  g.rect(20, 5, 14, 2, GUN);
  g.rect(18, 5, 3, 1, GUN_L);
  g.rect(27, 7, 3, 2, GUN);
  // wheels
  for (const wx of [11, 38]) {
    g.disc(wx, 23, 5, 0x24242b);
    g.disc(wx, 23, 2, 0x8a8f8a);
    g.px(wx + (f ? 3 : 0), 23 + (f ? 0 : 3), 0x55555f);
    g.px(wx - (f ? 3 : 0), 23 - (f ? 0 : 3), 0x55555f);
  }
  return g.outline();
}

function tank(f: number, hull = 0x5b6b5a, hullS = 0x3e4b42, hullL = 0x7d8f78) {
  const g = new Bmp(84, 54);
  const steel = 0x2a2d36;
  // tracks
  g.rect(8, 40, 70, 12, steel);
  g.rect(5, 43, 76, 6, steel);
  for (let x = 6 + f * 2; x < 80; x += 4) {
    g.px(x, 40, 0x6a7284);
    g.px(x + 1, 51, 0x6a7284);
  }
  for (const wx of [13, 25, 37, 49, 61, 73]) {
    g.disc(wx, 46, 4, 0x4a4f5c);
    g.disc(wx, 46, 1, 0x9aa3ad);
  }
  // hull
  g.rect(7, 28, 70, 12, hull);
  g.rect(3, 32, 5, 7, hull);
  g.rect(7, 28, 70, 2, hullL);
  g.rect(3, 37, 74, 3, hullS);
  for (let x = 12; x < 74; x += 8) g.px(x, 33, hullS);
  g.rect(74, 23, 5, 6, steel);
  g.px(60, 33, 0xd83a2e);
  g.rect(59, 34, 3, 1, 0xd83a2e);
  g.px(60, 35, 0xd83a2e);
  // turret
  g.rect(24, 13, 36, 15, hull);
  g.rect(26, 11, 30, 2, hullL);
  g.rect(24, 24, 36, 4, hullS);
  g.rect(52, 13, 8, 15, hullS);
  g.rect(21, 15, 4, 11, steel);
  // cannon
  g.rect(3, 18, 19, 5, steel);
  g.rect(3, 18, 19, 1, 0x6a7284);
  g.rect(1, 16, 5, 9, steel);
  g.rect(1, 16, 5, 1, 0x6a7284);
  // mortar
  g.rect(63, 5, 4, 9, steel);
  g.rect(62, 4, 6, 2, 0x6a7284);
  g.rect(60, 12, 10, 2, hullS);
  // hatch and commander
  g.rect(40, 9, 13, 3, hullS);
  g.rect(42, 5, 9, 4, 0x3a3a48);
  g.px(42, 5, 0xf2c94c);
  g.px(50, 5, 0xf2c94c);
  g.rect(43, 2, 6, 3, SKIN);
  g.rect(43, 3, 4, 1, OUT);
  g.rect(42, 0, 8, 2, 0xb5302c);
  g.px(49, 2, 0xb5302c);
  return g.outline();
}

/** The last boss: a walking war machine, facing left like the tank, with its cannon and launcher in the same places. */
function mech(f: number) {
  const g = new Bmp(84, 54);
  const arm = 0x8a3a34;
  const armS = 0x5e2422;
  const armL = 0xb85a4a;
  const steel = 0x2a2d36;
  const steelL = 0x6a7284;
  const leg = (x: number, lift: number) => {
    g.rect(x, 34, 8, 10 - lift, steel);
    g.rect(x + 1, 34, 2, 10 - lift, steelL);
    g.rect(x - 3, 44 - lift, 14, 5, arm);
    g.rect(x - 3, 47 - lift, 14, 2, armS);
    g.rect(x - 5, 49 - lift, 18, 3, steel);
  };
  leg(22, f ? 2 : 0);
  leg(52, f ? 0 : 2);
  g.rect(16, 30, 52, 5, steel);
  g.rect(16, 30, 52, 1, steelL);
  g.rect(12, 8, 58, 22, arm);
  g.rect(12, 8, 58, 2, armL);
  g.rect(12, 25, 58, 5, armS);
  g.rect(60, 10, 10, 20, armS);
  g.rect(16, 12, 16, 7, 0x1c1f24);
  g.rect(17, 13, 14, 2, 0x5fd0e0);
  g.rect(17, 15, 5, 2, 0x3a9ab0);
  g.px(46, 15, 0xf2c94c);
  g.rect(45, 16, 3, 1, 0xf2c94c);
  g.px(46, 17, 0xf2c94c);
  for (let x = 38; x < 60; x += 6) g.px(x, 22, armS);
  g.rect(3, 18, 12, 5, steel);
  g.rect(3, 18, 12, 1, steelL);
  g.rect(1, 16, 5, 9, steel);
  g.rect(1, 16, 5, 1, steelL);
  g.rect(61, 2, 8, 7, steel);
  g.rect(61, 2, 8, 1, steelL);
  g.px(63, 4, 0xe0402f);
  g.px(66, 4, 0xe0402f);
  g.rect(34, 4, 10, 4, steel);
  g.rect(36, 5, 2, 1, 0xe0402f);
  g.rect(70, 12, 6, 12, steel);
  g.rect(72, 9, 2, 3, steelL);
  return g.outline();
}

/** The mountain boss: a gunship facing left. The body the shots hit sits 6 px inside this picture. */
function heli(f: number) {
  const g = new Bmp(84, 34);
  const body = 0x4a6a7a;
  const bodyS = 0x324a58;
  const bodyL = 0x6f93a4;
  const steel = 0x2a2d36;
  g.rect(40, 14, 38, 4, body);
  g.rect(40, 17, 38, 1, bodyS);
  g.rect(74, 7, 5, 9, body);
  if (f) g.rect(80, 5, 1, 12, steel);
  else g.rect(76, 10, 7, 1, steel);
  g.rect(10, 10, 34, 16, body);
  g.rect(6, 13, 6, 11, body);
  g.rect(14, 8, 26, 2, body);
  g.rect(14, 8, 26, 1, bodyL);
  g.rect(8, 22, 36, 4, bodyS);
  g.rect(12, 26, 30, 2, bodyS);
  g.rect(8, 12, 12, 8, 0x1c2a34);
  g.rect(9, 13, 10, 2, 0x5fd0e0);
  g.rect(9, 15, 4, 2, 0x3a9ab0);
  g.px(30, 15, 0xd83a2e);
  g.rect(29, 16, 3, 1, 0xd83a2e);
  g.px(30, 17, 0xd83a2e);
  g.rect(2, 23, 10, 2, steel);
  g.rect(10, 22, 4, 4, steel);
  g.rect(20, 25, 12, 4, steel);
  g.px(20, 26, 0xe0402f);
  g.px(20, 28, 0xe0402f);
  g.rect(12, 31, 30, 1, steel);
  g.rect(16, 28, 1, 3, steel);
  g.rect(36, 28, 1, 3, steel);
  g.rect(26, 4, 3, 4, steel);
  if (f) g.rect(2, 3, 52, 1, 0x9aa3ad);
  else {
    g.rect(16, 3, 24, 1, 0x9aa3ad);
    g.rect(2, 3, 14, 1, 0x9aa3ad, 90);
    g.rect(40, 3, 14, 1, 0x9aa3ad, 90);
  }
  return g.outline();
}

function drone(f: number) {
  const g = new Bmp(18, 12);
  g.rect(5, 4, 8, 5, 0x5a6270);
  g.rect(5, 4, 8, 1, 0x8a94a4);
  g.rect(5, 8, 8, 1, 0x3a404c);
  g.rect(2, 3, 14, 1, 0x30343f);
  g.rect(f ? 1 : 2, 2, f ? 5 : 3, 1, 0xc9ced4);
  g.rect(f ? 12 : 13, 2, f ? 5 : 3, 1, 0xc9ced4);
  g.rect(8, 6, 2, 2, 0xff5a4a);
  g.rect(8, 9, 2, 2, 0x30343f);
  return g.outline();
}

function supply(med: boolean) {
  const g = new Bmp(12, 12);
  if (med) {
    g.rect(1, 1, 10, 10, PALE);
    g.rect(1, 9, 10, 2, 0xc9c4a4);
    g.rect(5, 3, 2, 6, 0xe0402f);
    g.rect(3, 5, 6, 2, 0xe0402f);
  } else {
    g.rect(1, 1, 10, 10, 0x4f6b3a);
    g.rect(1, 1, 10, 2, 0x6f8f4a);
    g.rect(1, 9, 10, 2, 0x33482a);
    g.rect(4, 5, 4, 4, PALE);
    g.rect(5, 3, 2, 2, PALE);
    g.px(7, 3, PALE);
  }
  return g.outline();
}

function crate() {
  const g = new Bmp(18, 18);
  g.rect(1, 1, 16, 16, 0xb98144);
  g.rect(1, 1, 16, 2, 0xd9a35c);
  g.rect(1, 15, 16, 2, WOOD_S);
  g.rect(1, 1, 2, 16, 0x9a6a35);
  g.rect(15, 1, 2, 16, WOOD_S);
  g.line(3, 14, 14, 3, WOOD_S);
  g.line(3, 13, 13, 3, 0x9a6a35);
  g.px(2, 2, PALE);
  g.px(15, 2, PALE);
  g.px(2, 15, 0x3b2b22);
  g.px(15, 15, 0x3b2b22);
  return g.outline();
}

function barrel() {
  const g = new Bmp(14, 18);
  g.rect(1, 1, 12, 16, 0xc8402e);
  g.rect(1, 1, 3, 16, 0xe2644a);
  g.rect(10, 1, 3, 16, 0x8f2a22);
  g.rect(1, 5, 12, 1, 0x5a1c1a);
  g.rect(1, 12, 12, 1, 0x5a1c1a);
  g.rect(3, 7, 8, 4, 0xf2c94c);
  g.line(4, 10, 6, 7, OUT);
  g.line(7, 10, 9, 7, OUT);
  g.rect(2, 1, 10, 1, 0xf08a6a);
  return g.outline();
}

function rock() {
  const g = new Bmp(30, 18);
  g.disc(9, 10, 7, 0x8a8f8a);
  g.disc(18, 8, 7, 0x8a8f8a);
  g.disc(23, 11, 5, 0x8a8f8a);
  g.rect(2, 10, 26, 7, 0x8a8f8a);
  g.rect(2, 13, 26, 4, 0x666b70);
  g.disc(16, 6, 3, 0xaab0a8);
  g.disc(8, 8, 2, 0xaab0a8);
  g.line(12, 9, 14, 14, 0x666b70);
  g.rect(15, 1, 6, 1, 0x5fae45);
  g.rect(13, 2, 9, 1, 0x4f9a3a);
  g.rect(5, 4, 5, 1, 0x4f9a3a);
  const o = new Bmp(30, 18);
  // keep only the box the solid occupies
  for (let y = 1; y < 17; y++) for (let x = 1; x < 29; x++) if (g.a(x, y)) o.d.set(g.d.subarray((y * 30 + x) * 4, (y * 30 + x) * 4 + 4), (y * 30 + x) * 4);
  return o.outline();
}

function sandbags() {
  const g = new Bmp(28, 18);
  const bag = (x: number, y: number, w: number) => {
    g.rect(x + 1, y, w - 2, 5, 0xcdb37a);
    g.rect(x, y + 1, w, 3, 0xcdb37a);
    g.rect(x + 1, y + 4, w - 2, 1, 0x94804f);
    g.rect(x + 2, y, w - 4, 1, 0xe6d3a0);
    g.px(x + w - 2, y + 2, 0x94804f);
  };
  bag(5, 1, 9);
  bag(14, 1, 9);
  bag(1, 6, 9);
  bag(10, 6, 9);
  bag(19, 6, 8);
  bag(1, 11, 9);
  bag(10, 11, 9);
  bag(19, 11, 8);
  g.rect(1, 16, 26, 1, 0x94804f);
  return g.outline();
}

function tent() {
  const g = new Bmp(48, 30);
  for (let y = 0; y < 26; y++) {
    const half = Math.round((y / 25) * 21) + 2;
    g.rect(24 - half, 2 + y, half * 2, 1, y % 7 === 6 ? 0x50602f : 0x6b7c3d);
    g.rect(24 - half, 2 + y, Math.max(2, Math.round(half * 0.45)), 1, 0x50602f);
  }
  for (let y = 10; y < 26; y++) {
    const half = Math.round(((y - 10) / 15) * 5) + 1;
    g.rect(24 - half, 2 + y, half * 2, 1, 0x1f2a1c);
  }
  g.rect(22, 0, 4, 3, WOOD);
  return g.outline();
}

function tower() {
  const g = new Bmp(38, 66);
  g.rect(3, 1, 32, 4, 0x50602f);
  g.rect(1, 4, 36, 2, 0x6b7c3d);
  g.rect(4, 6, 2, 18, WOOD_S);
  g.rect(32, 6, 2, 18, WOOD_S);
  g.rect(1, 16, 36, 1, WOOD);
  g.rect(1, 24, 36, 3, WOOD);
  g.rect(1, 26, 36, 1, WOOD_S);
  for (const x of [5, 30]) g.rect(x, 27, 3, 38, WOOD_S);
  g.line(7, 28, 30, 45, WOOD);
  g.line(30, 28, 7, 45, WOOD);
  g.line(7, 46, 30, 63, WOOD);
  g.line(30, 46, 7, 63, WOOD);
  g.rect(5, 45, 28, 1, WOOD);
  return g.outline();
}

function bunker() {
  const g = new Bmp(76, 48);
  g.rect(3, 8, 70, 39, 0x8c9088);
  g.rect(3, 38, 70, 9, 0x6c7068);
  g.rect(3, 8, 4, 39, 0x6c7068);
  g.rect(1, 2, 74, 6, 0xa9ada3);
  g.rect(1, 6, 74, 2, 0x6c7068);
  g.rect(10, 18, 26, 5, 0x1c1f24);
  g.rect(10, 17, 26, 1, 0x6c7068);
  g.rect(52, 22, 13, 25, 0x2b3038);
  g.rect(53, 23, 11, 1, 0x4a515c);
  g.px(62, 34, 0xf2c94c);
  const r = rng(7);
  for (let i = 0; i < 30; i++) g.px(4 + Math.floor(r() * 68), 10 + Math.floor(r() * 34), 0x7c8078);
  for (let x = 2; x < 74; x += 3) if (r() > 0.4) g.rect(x, 1, 2, 1 + Math.floor(r() * 2), 0x4f9a3a);
  return g.outline();
}

function ledge(w: number, t: Theme) {
  const g = new Bmp(w + 2, 14);
  const r = rng(w);
  for (let x = 0; x < w; x++) {
    const depth = 6 + Math.round(Math.sin((x / w) * Math.PI) * 4 + r() * 1.5);
    g.rect(1 + x, 1, 1, 4, t.top);
    g.rect(1 + x, 5, 1, Math.min(depth, 8), x % 5 === 0 ? t.dirtD : t.dirt);
    if (r() > 0.55) g.px(1 + x, 1, t.topL);
    g.px(1 + x, 4, t.topD);
  }
  return g.outline();
}

function groundTile(seed: number, t: Theme) {
  const g = new Bmp(16, 28);
  const r = rng(seed);
  g.rect(0, 0, 16, 5, t.top);
  g.rect(0, 5, 16, 1, t.topD);
  g.rect(0, 6, 16, 22, t.dirt);
  g.rect(0, 6, 16, 2, t.dirtD);
  for (let x = 0; x < 16; x++) {
    if (r() > 0.5) g.px(x, 0, t.topL);
    if (r() > 0.7) g.px(x, 1, t.topL);
    if (r() > 0.6) g.px(x, 6, t.topD);
  }
  for (let i = 0; i < 14; i++) g.px(Math.floor(r() * 16), 9 + Math.floor(r() * 18), r() > 0.5 ? t.dirtD : t.dirtL);
  return g;
}

function bush(seed: number, t: Theme) {
  const g = new Bmp(28, 16);
  const r = rng(seed);
  for (let i = 0; i < 7; i++) g.disc(5 + Math.floor(r() * 18), 9 + Math.floor(r() * 3), 3 + Math.floor(r() * 3), t.bush);
  for (let i = 0; i < 6; i++) g.disc(5 + Math.floor(r() * 18), 7 + Math.floor(r() * 3), 2, t.bushL);
  for (let i = 0; i < 6; i++) g.px(4 + Math.floor(r() * 20), 4 + Math.floor(r() * 5), t.bushHi);
  g.rect(2, 13, 24, 3, t.bush);
  return g.outline(t.bushOut);
}

function flag(color: number, f: number) {
  const g = new Bmp(22, 44);
  g.rect(2, 2, 2, 41, 0x9aa3ad);
  g.px(2, 1, 0xf2c94c);
  g.px(3, 1, 0xf2c94c);
  for (let x = 0; x < 15; x++) {
    const wave = Math.round(Math.sin((x + f * 3) / 2.4));
    g.rect(4 + x, 4 + wave, 1, 9, color);
    g.px(4 + x, 4 + wave, 0xffffff, 60);
  }
  g.rect(9, 8, 3, 2, PALE);
  return g.outline();
}

function fence() {
  const g = new Bmp(18, 18);
  g.rect(8, 2, 2, 15, WOOD_S);
  for (const y of [5, 10]) {
    g.rect(0, y, 18, 1, 0x7a8088);
    for (let x = 2; x < 18; x += 5) {
      g.px(x, y - 1, 0x9aa3ad);
      g.px(x, y + 1, 0x9aa3ad);
    }
  }
  return g;
}

function sign() {
  const g = new Bmp(18, 22);
  g.rect(8, 11, 2, 10, WOOD_S);
  g.rect(2, 2, 14, 10, 0xd9a35c);
  g.rect(2, 10, 14, 2, WOOD);
  g.line(5, 4, 12, 9, 0xb5302c);
  g.line(12, 4, 5, 9, 0xb5302c);
  return g.outline();
}

const DIGITS = [
  "01110100011001110101110011000101110",
  "00100011000010000100001000010001110",
  "01110100010000100010001000100011111",
  "11110000010000101110000010000111110",
  "00010001100101010010111110001000010",
  "11111100001111000001000011000101110",
  "00110010001000011110100011000101110",
  "11111000010001000100010000100001000",
  "01110100011000101110100011000101110",
  "01110100011000101111000010001001100",
  "00000000001000101010001000101010001",
];

function glyph(bits: string) {
  const g = new Bmp(7, 9);
  for (let i = 0; i < 35; i++) if (bits[i] === "1") g.px(1 + (i % 5), 1 + Math.floor(i / 5), PALE);
  return g.outline();
}

function icon(name: string) {
  const g = new Bmp(16, 16);
  if (name === "arrow") {
    for (let i = 0; i < 6; i++) g.rect(9 - i, 2 + i, 1 + i, 1, PALE);
    for (let i = 0; i < 6; i++) g.rect(4 + i, 8 + i, 6 - i, 1, PALE);
  } else if (name === "jump") {
    for (let i = 0; i < 6; i++) g.rect(7 - i, 2 + i, 2 + i * 2, 1, PALE);
    g.rect(6, 8, 4, 6, PALE);
  } else if (name === "fire") {
    g.rect(2, 6, 8, 4, PALE);
    g.rect(10, 7, 3, 2, 0xff9a1f);
    g.rect(13, 7, 2, 2, PALE);
    g.rect(2, 6, 2, 4, 0xc9c4a4);
    g.px(10, 6, 0xff9a1f);
    g.px(10, 9, 0xff9a1f);
  } else if (name === "grenade") {
    g.disc(7, 10, 4, PALE);
    g.rect(6, 3, 3, 3, PALE);
    g.rect(9, 2, 3, 1, PALE);
    g.rect(11, 3, 1, 3, PALE);
    g.rect(6, 9, 3, 1, 0x1d3529);
    g.rect(7, 8, 1, 4, 0x1d3529);
  } else {
    g.rect(4, 3, 3, 10, PALE);
    g.rect(9, 3, 3, 10, PALE);
  }
  return g;
}

function button(on: boolean) {
  const g = new Bmp(32, 32);
  g.disc(15.5, 15.5, 15, PALE, on ? 255 : 190);
  g.disc(15.5, 15.5, 13, on ? 0xff9a1f : 0x0c1a14, on ? 235 : 150);
  return g;
}

/** Desert mesas and cacti, snowy pines, or the fortress's buildings and pylons: the two closer backdrop layers. */
function scenery(mid: boolean, theme: number) {
  const W = 256;
  const H = mid ? 120 : 150;
  const g = new Bmp(W, H);
  const [body, light, dark] = mid ? THEMES[theme].mid : THEMES[theme].near;
  const base = mid ? 34 : 26;
  const floor = H - base;
  const r = rng(theme * 100 + (mid ? 21 : 55));
  const wrap = (fn: (ox: number) => void) => {
    fn(0);
    fn(-W);
    fn(W);
  };
  const n = theme === 2 ? (mid ? 12 : 7) : mid ? 6 : 5;
  for (let i = 0; i < n; i++) {
    const x = Math.floor((i + r() * 0.7) * (W / n));
    const a = r();
    const b = r();
    const c = r();
    const lit: [number, number][] = [];
    for (let j = 0; j < 14; j++) lit.push([r(), r()]);
    wrap((ox) => {
      const X = x + ox;
      if (theme === 1 && mid) {
        const w = 26 + Math.floor(a * 30);
        const h = 28 + Math.floor(b * 38);
        g.rect(X - 5, floor - Math.floor(h * 0.45), w + 10, Math.floor(h * 0.45), body);
        g.rect(X, floor - h, w, h, body);
        g.rect(X, floor - h, w, 2, light);
        g.rect(X, floor - h + 2, 4, h - 2, dark);
        for (const [u, v] of lit) g.rect(X + 4 + Math.floor(u * (w - 6)), floor - h + 6 + Math.floor(v * (h - 10)), 1, 3, dark);
      } else if (theme === 1) {
        const h = 44 + Math.floor(a * 50);
        const y = floor - h;
        g.rect(X, y, 6, h, body);
        g.rect(X + 1, y - 1, 4, 1, body);
        g.rect(X + 1, y, 1, h, light);
        const la = y + Math.floor(h * (0.3 + b * 0.2));
        const ra = y + Math.floor(h * (0.45 + c * 0.2));
        g.rect(X - 8, la, 8, 4, body);
        g.rect(X - 8, la - 12, 4, 12, body);
        g.rect(X - 7, la - 12, 1, 12, light);
        g.rect(X + 6, ra, 8, 4, body);
        g.rect(X + 10, ra - 16, 4, 16, body);
        g.disc(X + 24 + Math.floor(c * 20), floor, 5 + Math.floor(b * 5), dark);
      } else if (theme === 2) {
        const h = (mid ? 44 : 64) + Math.floor(a * (mid ? 30 : 56));
        const half = (mid ? 9 : 13) + Math.floor(b * 5);
        const tier = mid ? 11 : 15;
        const top = floor - h;
        g.rect(X - 1, top + h - 8, 3, 12, dark);
        for (let y = 0; y < h - 6; y++) {
          const k = Math.round(((y % tier) / tier) * half * 0.55 + (y / h) * half * 0.6);
          g.rect(X - k, top + y, k * 2 + 1, 1, body);
          if (k > 1) g.rect(X - k, top + y, Math.max(1, Math.floor(k * 0.7)), 1, y % tier < tier - 3 ? light : dark);
        }
      } else if (mid) {
        const w = 22 + Math.floor(a * 28);
        const h = 30 + Math.floor(b * 52);
        g.rect(X, floor - h, w, h, body);
        g.rect(X, floor - h, 2, h, dark);
        g.rect(X + Math.floor(w / 2), floor - h - 10, 1, 10, body);
        if (c > 0.5) g.rect(X + 3, floor - h - 5, 6, 5, body);
        for (const [u, v] of lit) g.rect(X + 4 + Math.floor((u * (w - 8)) / 4) * 4, floor - h + 5 + Math.floor((v * (h - 8)) / 6) * 6, 2, 2, light);
      } else {
        const h = 70 + Math.floor(a * 60);
        const y = floor - h;
        g.rect(X, y, 3, h, body);
        g.rect(X + 14, y, 3, h, body);
        for (let k = 0; k + 16 <= h; k += 16) {
          g.line(X + 2, y + k, X + 14, y + k + 16, body);
          g.line(X + 14, y + k, X + 2, y + k + 16, body);
          g.rect(X, y + k, 17, 1, body);
        }
        g.rect(X - 6, y, 29, 3, body);
        g.rect(X - 6, y + 3, 2, 2, light);
        g.rect(X + 21, y + 3, 2, 2, light);
      }
    });
  }
  g.rect(0, floor, W, base, body);
  if (theme === 3) {
    for (let x = 0; x < W; x += 16) {
      g.rect(x, floor - 4, 8, 4, body);
      if ((x / 16) % 4 === 1) g.rect(x + 3, floor + 4, 2, 2, light);
    }
    g.rect(0, floor + 10, W, 1, dark);
  } else
    for (let i = 0; i < 40; i++) {
      const x = Math.floor(r() * W);
      const y = floor + Math.floor(r() * 4);
      const rad = 3 + Math.floor(r() * 4);
      wrap((ox) => g.disc(x + ox, y, rad, i % 3 ? body : theme === 2 ? light : dark));
    }
  return g;
}

function backdrop(kind: "far" | "mid" | "near", theme: number) {
  const W = 256;
  if (kind === "far") {
    const g = new Bmp(W, 90);
    const [c1, c2] = THEMES[theme].far;
    if (theme === 3) {
      const r = rng(91);
      for (let x = 0; x < W; ) {
        const w = 8 + Math.floor(r() * 14);
        const h = 30 + Math.floor(r() * 44);
        g.rect(x, 90 - h, w, h, c1);
        if (r() > 0.5) g.rect(x + Math.floor(w / 2), 82 - h, 1, 8, c1);
        x += w + Math.floor(r() * 6);
      }
      for (let x = 0; x < W; ) {
        const w = 10 + Math.floor(r() * 16);
        const h = 16 + Math.floor(r() * 26);
        g.rect(x, 90 - h, w, h, c2);
        x += w;
      }
      return g;
    }
    const k = (2 * Math.PI) / W;
    for (let x = 0; x < W; x++) {
      const h1 = 52 + 16 * Math.sin(k * x) + 9 * Math.sin(k * 3 * x + 1) + 4 * Math.sin(k * 7 * x + 2);
      g.rect(x, 90 - Math.round(h1), 1, Math.round(h1), c1);
      if (theme === 2) g.rect(x, 90 - Math.round(h1), 1, Math.max(0, Math.round((h1 - 55) * 0.6)), 0xffffff);
      const h2 = 30 + 11 * Math.sin(k * 2 * x + 0.5) + 6 * Math.sin(k * 5 * x + 1.3) + 2 * Math.sin(k * 11 * x);
      g.rect(x, 90 - Math.round(h2), 1, Math.round(h2), c2);
    }
    return g;
  }
  if (theme !== 0) return scenery(kind === "mid", theme);
  const mid = kind === "mid";
  const H = mid ? 120 : 150;
  const g = new Bmp(W, H);
  const r = rng(mid ? 21 : 55);
  const leaf = mid ? 0x3c8163 : 0x1d5237;
  const leafL = mid ? 0x4c9672 : 0x2a6b45;
  const trunk = mid ? 0x2f6650 : 0x1a3527;
  const wrap = (fn: (ox: number) => void) => {
    fn(0);
    fn(-W);
    fn(W);
  };
  const n = mid ? 13 : 8;
  for (let i = 0; i < n; i++) {
    const x = Math.floor((i + r() * 0.7) * (W / n));
    const top = mid ? 26 + Math.floor(r() * 26) : 22 + Math.floor(r() * 40);
    const tw = mid ? 3 : 5 + Math.floor(r() * 3);
    const parts: [number, number, number][] = [];
    for (let j = 0; j < (mid ? 6 : 8); j++) parts.push([Math.floor((r() - 0.5) * (mid ? 30 : 46)), Math.floor((r() - 0.5) * 18), (mid ? 8 : 10) + Math.floor(r() * 8)]);
    wrap((ox) => {
      g.rect(x + ox, top, tw, H - top, trunk);
      if (!mid) g.rect(x + ox + tw - 1, top, 1, H - top, 0x0f2219);
      for (const [dx, dy, rad] of parts) g.disc(x + ox + dx, top + dy, rad, leaf);
      for (const [dx, dy, rad] of parts) g.disc(x + ox + dx - 3, top + dy - 4, Math.max(2, rad - 5), leafL);
      if (!mid) for (const [dx, dy, rad] of parts) g.rect(x + ox + dx, top + dy + rad - 2, 1, 10 + rad, leaf);
    });
  }
  g.rect(0, H - (mid ? 34 : 26), W, mid ? 34 : 26, leaf);
  for (let i = 0; i < 40; i++) {
    const x = Math.floor(r() * W);
    wrap((ox) => g.disc(x + ox, H - (mid ? 34 : 26) + Math.floor(r() * 4), 3 + Math.floor(r() * 4), i % 3 ? leaf : leafL));
  }
  return g;
}

export type SpriteSheet = { width: number; height: number; pixels: Uint8Array; frames: Record<string, Frame> };

let sheet: SpriteSheet | null = null;

export function buildSprites(): SpriteSheet {
  if (sheet) return sheet;
  const atlas = new Bmp(512, 1024);
  const frames: Record<string, Frame> = {};
  let cx = 1;
  let cy = 1;
  let rowH = 0;
  const add = (name: string, b: Bmp) => {
    if (cx + b.w + 1 > atlas.w) {
      cx = 1;
      cy += rowH + 1;
      rowH = 0;
    }
    if (cy + b.h > atlas.h) throw new Error(`No room left for the picture ${name}`);
    atlas.blit(b, cx, cy);
    frames[name] = { x: cx, y: cy, w: b.w, h: b.h };
    cx += b.w + 1;
    rowH = Math.max(rowH, b.h);
  };

  add("tank0", tank(0));
  add("tank1", tank(1));
  add("tankWreck", tank(0).shade(0.38));
  const sand: [number, number, number] = [0xb89a5a, 0x8a6f3c, 0xd8bc7a];
  add("tankD0", tank(0, ...sand));
  add("tankD1", tank(1, ...sand));
  add("tankDWreck", tank(0, ...sand).shade(0.38));
  add("mech0", mech(0));
  add("mech1", mech(1));
  add("mechWreck", mech(0).shade(0.38));
  add("heli0", heli(0));
  add("heli1", heli(1));
  add("heliWreck", heli(0).shade(0.38));
  add("drone0", drone(0));
  add("drone1", drone(1));
  add("pick_med", supply(true));
  add("pick_ammo", supply(false));
  add("jeep0", jeep(0));
  add("jeep1", jeep(1));
  add("bunker", bunker());
  add("tower", tower());
  add("tent", tent());
  for (let i = 0; i < 6; i++) add(`boom${i}`, explosion(i));

  const heroIdle = soldier(HERO, stand);
  add("hero_idle", heroIdle);
  walk(2, 2, 0, "gun").forEach((p, i) => add(`hero_walk${i}`, soldier(HERO, p)));
  walk(3, 3, 1, "gun").forEach((p, i) => add(`hero_run${i}`, soldier(HERO, p)));
  add("hero_jump", soldier(HERO, { a: [-1, 3], b: [2, 1], bob: 0, lean: 0, arm: "gun", tail: 1 }));
  add("hero_throw", soldier(HERO, { ...stand, arm: "up" }));
  add("hero_dead", soldier(HERO, { ...stand, arm: "none" }).rot90());
  add("rifle_idle", soldier(RIFLE, stand));
  walk(2, 2, 0, "gun").forEach((p, i) => add(`rifle_walk${i}`, soldier(RIFLE, p)));
  add("rifle_dead", soldier(RIFLE, { ...stand, arm: "none" }).rot90());
  add("gren_idle", soldier(GREN, { ...stand, arm: "none" }));
  walk(2, 2, 0, "none").forEach((p, i) => add(`gren_walk${i}`, soldier(GREN, p)));
  add("gren_throw", soldier(GREN, { ...stand, arm: "up" }));
  add("gren_dead", soldier(GREN, { ...stand, arm: "none" }).rot90());
  walk(3, 3, 1, "knife").forEach((p, i) => add(`runner_run${i}`, soldier(RUNNER, p)));
  add("runner_dead", soldier(RUNNER, { ...stand, arm: "none" }).rot90());

  add("crate", crate());
  add("barrel", barrel());
  add("rock", rock());
  add("sandbag", sandbags());
  THEMES.forEach((t, i) => {
    add(`ground0_${i}`, groundTile(3, t));
    add(`ground1_${i}`, groundTile(9, t));
    add(`bush0_${i}`, bush(4, t));
    add(`bush1_${i}`, bush(12, t));
    for (const w of [32, 48, 64, 80]) add(`ledge${w}_${i}`, ledge(w, t));
  });
  add("flagRed0", flag(0xc8402e, 0));
  add("flagRed1", flag(0xc8402e, 1));
  add("flagHero0", flag(0x3d86b8, 0));
  add("flagHero1", flag(0x3d86b8, 1));
  add("fence", fence());
  add("sign", sign());

  // projectiles and effects
  const bullet = new Bmp(8, 4);
  bullet.rect(1, 1, 6, 2, 0xffd34a);
  bullet.rect(5, 1, 2, 2, 0xffffff);
  bullet.px(0, 1, 0xff9a1f);
  bullet.px(0, 2, 0xff9a1f);
  add("bullet", bullet);
  const orb = new Bmp(7, 7);
  orb.disc(3, 3, 2, 0xff5a4a);
  orb.px(3, 3, 0xffe6c8);
  orb.px(2, 2, 0xffb08a);
  add("orb", orb.outline(0x6e1410));
  const shell = new Bmp(10, 7);
  shell.rect(1, 2, 7, 3, 0x30343f);
  shell.rect(1, 2, 3, 3, 0xd9a35c);
  shell.px(8, 3, 0xff9a1f);
  shell.px(0, 3, 0xd9a35c);
  add("shell", shell.outline());
  const mortar = new Bmp(8, 8);
  mortar.disc(3.5, 3.5, 2, 0x30343f);
  mortar.px(3, 2, 0x9aa3ad);
  add("mortar", mortar.outline());
  const gren = new Bmp(8, 9);
  gren.disc(3.5, 5, 2, 0x4f6b3a);
  gren.rect(3, 1, 2, 2, 0x9aa3ad);
  gren.px(3, 4, 0x8fae6a);
  add("grenade", gren.outline());
  const bomb = new Bmp(8, 8);
  bomb.disc(3.5, 3.5, 2, 0xc8402e);
  bomb.px(3, 2, 0xffd34a);
  add("bomb", bomb.outline());
  for (let i = 0; i < 2; i++) {
    const m = new Bmp(10, 9);
    m.rect(0, 3, 5 + i * 3, 3, 0xffd34a);
    m.rect(0, 4, 7 + i * 3, 1, 0xffffff);
    m.px(2, 1 + i, 0xff9a1f);
    m.px(2, 7 - i, 0xff9a1f);
    m.px(4, 2, 0xffd34a);
    m.px(4, 6, 0xffd34a);
    add(`muzzle${i}`, m);
  }
  const spark = new Bmp(7, 7);
  spark.line(0, 3, 6, 3, 0xffd34a);
  spark.line(3, 0, 3, 6, 0xffd34a);
  spark.px(3, 3, 0xffffff);
  spark.px(1, 1, 0xff9a1f);
  spark.px(5, 5, 0xff9a1f);
  spark.px(5, 1, 0xff9a1f);
  spark.px(1, 5, 0xff9a1f);
  add("spark", spark);
  const mark = new Bmp(14, 5);
  mark.rect(0, 1, 14, 2, 0xe2532a);
  mark.rect(3, 0, 8, 4, 0xe2532a);
  mark.rect(5, 1, 4, 2, 0xffd34a);
  add("mark", mark);
  const go = new Bmp(22, 13);
  for (let i = 0; i < 6; i++) go.rect(13 + i, 1 + i, 1, 11 - i * 2, 0xffd34a);
  go.rect(2, 4, 11, 5, 0xffd34a);
  add("go", go.outline());

  // HUD
  const heart = new Bmp(9, 9);
  heart.rect(1, 2, 3, 3, 0xe0402f);
  heart.rect(5, 2, 3, 3, 0xe0402f);
  heart.rect(2, 1, 1, 1, 0xe0402f);
  heart.rect(6, 1, 1, 1, 0xe0402f);
  heart.rect(4, 3, 1, 2, 0xe0402f);
  heart.rect(2, 5, 5, 1, 0xe0402f);
  heart.rect(3, 6, 3, 1, 0xe0402f);
  heart.px(4, 7, 0xe0402f);
  heart.px(2, 2, 0xffb0a0);
  add("heart", heart.outline());
  const head = new Bmp(12, 10);
  for (let y = 0; y < 10; y++) for (let x = 0; x < 12; x++) {
    const i = ((y + 1) * 24 + (x + 5)) * 4;
    if (heroIdle.d[i + 3]) head.d.set(heroIdle.d.subarray(i, i + 4), (y * 12 + x) * 4);
  }
  add("head", head);
  const gi = new Bmp(9, 11);
  gi.disc(4, 6, 3, 0x6f8f4a);
  gi.rect(3, 1, 3, 2, 0xc9ced4);
  gi.px(6, 1, 0xc9ced4);
  gi.px(3, 5, 0xa9c97a);
  add("hudGrenade", gi.outline());
  const skull = new Bmp(9, 10);
  skull.rect(2, 1, 5, 5, PALE);
  skull.rect(1, 2, 7, 3, PALE);
  skull.rect(3, 6, 3, 2, PALE);
  skull.px(2, 3, OUT);
  skull.px(3, 3, OUT);
  skull.px(5, 3, OUT);
  skull.px(6, 3, OUT);
  skull.px(4, 5, OUT);
  skull.px(4, 7, OUT);
  add("skull", skull.outline());
  DIGITS.forEach((bits, i) => add(i === 10 ? "dx" : `d${i}`, glyph(bits)));
  add("btn", button(false));
  add("btnOn", button(true));
  for (const n of ["arrow", "jump", "fire", "grenade", "pause"]) add(`ic_${n}`, icon(n));

  sheet = { width: atlas.w, height: atlas.h, pixels: atlas.d, frames };
  return sheet;
}

export type Backdrop = { width: number; height: number; pixels: Uint8Array };
export function buildBackdrop(kind: "far" | "mid" | "near", theme = 0): Backdrop {
  const b = backdrop(kind, theme);
  return { width: b.w, height: b.h, pixels: b.d };
}
