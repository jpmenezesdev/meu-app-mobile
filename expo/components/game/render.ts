import {
  AlphaType,
  BlendMode,
  ClipOp,
  ColorType,
  FilterMode,
  MipmapMode,
  Skia,
  type SkCanvas,
  type SkColor,
  type SkImage,
  type SkPaint,
} from "@shopify/react-native-skia";

import { BASE_H, GROUND, MAX_HP, type Enemy, type Game } from "@/lib/game/engine";
import type { ButtonId, Layout, Pressed } from "@/lib/game/layout";
import { buildBackdrop, buildSprites, type Frame } from "@/lib/game/sprites";

type Art = {
  atlas: SkImage;
  frames: Record<string, Frame>;
  far: SkImage;
  mid: SkImage;
  near: SkImage;
  paint: SkPaint;
  white: SkPaint;
  fill: SkPaint;
};

let art: Art | null = null;
const colors = new Map<number, SkColor>();
const src = { x: 0, y: 0, width: 0, height: 0 };
const dst = { x: 0, y: 0, width: 0, height: 0 };

function image(width: number, height: number, pixels: Uint8Array): SkImage {
  const made = Skia.Image.MakeImage(
    { width, height, colorType: ColorType.RGBA_8888, alphaType: AlphaType.Unpremul },
    Skia.Data.fromBytes(pixels),
    width * 4,
  );
  if (!made) throw new Error("The game art could not be prepared");
  return made;
}

function getArt(): Art {
  if (art) return art;
  const sheet = buildSprites();
  const layer = (kind: "far" | "mid" | "near") => {
    const b = buildBackdrop(kind);
    return image(b.width, b.height, b.pixels);
  };
  const white = Skia.Paint();
  white.setColorFilter(Skia.ColorFilter.MakeBlend(Skia.Color("#ffffff"), BlendMode.SrcATop));
  const fill = Skia.Paint();
  fill.setAntiAlias(false);
  art = { atlas: image(sheet.width, sheet.height, sheet.pixels), frames: sheet.frames, far: layer("far"), mid: layer("mid"), near: layer("near"), paint: Skia.Paint(), white, fill };
  return art;
}

function color(hex: number): SkColor {
  let c = colors.get(hex);
  if (!c) {
    c = Skia.Color(`#${hex.toString(16).padStart(6, "0")}`);
    colors.set(hex, c);
  }
  return c;
}

function rect(c: SkCanvas, a: Art, x: number, y: number, w: number, h: number, hex: number, alpha = 1) {
  a.fill.setColor(color(hex));
  a.fill.setAlphaf(alpha);
  dst.x = x;
  dst.y = y;
  dst.width = w;
  dst.height = h;
  c.drawRect(dst, a.fill);
}

function spr(c: SkCanvas, a: Art, name: string, x: number, y: number, flip = false, scale = 1, paint: SkPaint = a.paint) {
  const f = a.frames[name];
  if (!f) return;
  src.x = f.x;
  src.y = f.y;
  src.width = f.w;
  src.height = f.h;
  dst.y = y;
  dst.width = f.w * scale;
  dst.height = f.h * scale;
  if (flip) {
    c.save();
    c.translate(x + f.w * scale, 0);
    c.scale(-1, 1);
    dst.x = 0;
    c.drawImageRectOptions(a.atlas, src, dst, FilterMode.Nearest, MipmapMode.None, paint);
    c.restore();
  } else {
    dst.x = x;
    c.drawImageRectOptions(a.atlas, src, dst, FilterMode.Nearest, MipmapMode.None, paint);
  }
}

function number(c: SkCanvas, a: Art, value: string, x: number, y: number) {
  for (let i = 0; i < value.length; i++) spr(c, a, value[i] === "x" ? "dx" : `d${value[i]}`, x + i * 6, y);
}

function tile(c: SkCanvas, a: Art, img: SkImage, cam: number, factor: number, y: number, viewW: number) {
  const w = img.width();
  src.x = 0;
  src.y = 0;
  src.width = w;
  src.height = img.height();
  dst.y = y;
  dst.width = w;
  dst.height = img.height();
  for (let x = -(Math.floor(cam * factor) % w); x < viewW; x += w) {
    dst.x = x;
    c.drawImageRectOptions(img, src, dst, FilterMode.Nearest, MipmapMode.None, a.paint);
  }
}

function soldier(c: SkCanvas, a: Art, e: Enemy, g: Game) {
  const base = e.type === "rifle" ? "rifle" : "runner";
  const cx = Math.round(e.x + e.w / 2);
  const bottom = Math.round(e.y + e.h);
  if (e.dead) {
    if (e.deadT > 0.8 && Math.floor(g.time * 16) % 2) return;
    spr(c, a, `${base}_dead`, cx - 13, bottom - 18, e.face < 0);
    return;
  }
  const frame = Math.floor(e.anim * 9) % 4;
  const name = e.type === "runner" ? `runner_run${frame}` : e.vx !== 0 ? `rifle_walk${frame}` : "rifle_idle";
  spr(c, a, name, cx - 12, bottom - 25, e.face < 0, 1, e.flash > 0 ? a.white : a.paint);
  if (e.aim > 0 && Math.floor(g.time * 14) % 2) rect(c, a, cx - 1, bottom - 32, 2, 4, 0xffd34a);
  if (e.flash < 0) spr(c, a, "muzzle0", e.face > 0 ? cx + 10 : cx - 20, bottom - 18, e.face < 0);
}

const SKY = [0x86c9bd, 0x9dd6bf, 0xb6e2c0, 0xcdebc2];

/** Draws one frame: the jungle, everything in it, the status line and the touch controls. */
export function drawFrame(c: SkCanvas, g: Game, L: Layout, held: Pressed, controls: boolean, calm: boolean) {
  const a = getArt();
  const { scene, s, viewW, viewH } = L;
  const oy = viewH - BASE_H;
  const cam = Math.floor(g.cam);
  const p = g.player;

  rect(c, a, 0, 0, L.W, L.H, 0x0c1a14);
  c.save();
  c.translate(scene.x, scene.y);
  dst.x = 0;
  dst.y = 0;
  dst.width = scene.w;
  dst.height = scene.h;
  c.clipRect(dst, ClipOp.Intersect, false);
  c.scale(s, s);

  const horizon = oy + GROUND - 60;
  rect(c, a, 0, 0, viewW, viewH, 0xdff2c8);
  SKY.forEach((hex, i) => rect(c, a, 0, (horizon * i) / SKY.length, viewW, horizon / SKY.length + 1, hex));

  c.save();
  const shake = calm ? 0 : g.shake;
  c.translate(Math.round((Math.sin(g.time * 91) * shake) / 2), oy + Math.round((Math.cos(g.time * 77) * shake) / 2));
  tile(c, a, a.far, cam, 0.12, GROUND - 100, viewW);
  tile(c, a, a.mid, cam, 0.3, GROUND - 118, viewW);
  tile(c, a, a.near, cam, 0.55, GROUND - 148, viewW);
  rect(c, a, -4, GROUND, viewW + 8, viewH, 0x6b4a2f);

  c.save();
  c.translate(-cam, 0);
  const x0 = cam - 90;
  const x1 = cam + viewW + 10;
  for (let x = Math.floor(cam / 16) * 16 - 16; x < x1; x += 16) spr(c, a, (x / 16) % 3 === 0 ? "ground1" : "ground0", x, GROUND - 1);
  const wave = Math.floor(g.time * 4) % 2;
  for (const d of g.decor) {
    if (d.fg || d.x < x0 || d.x > x1) continue;
    const name = d.anim ? `${d.spr}${wave}` : d.spr;
    spr(c, a, name, d.x, GROUND - a.frames[name].h + 1);
  }
  for (const pl of g.plats) if (pl.spr && pl.x > x0 && pl.x < x1) spr(c, a, pl.spr, pl.x - 1, pl.y - 1);
  for (const o of g.solids) {
    if (o.dead || o.x < x0 || o.x > x1) continue;
    spr(c, a, o.kind, o.x - 1, o.y - 1, false, 1, o.fuse >= 0 ? a.white : a.paint);
  }

  for (const e of g.enemies) {
    if (!e.awake || e.x < x0 || e.x > x1) continue;
    if (e.type === "jeep") {
      if (e.dead) continue;
      spr(c, a, `jeep${Math.floor(e.anim * 10) % 2}`, Math.round(e.x) - 2, Math.round(e.y + e.h) - 29, false, 1, e.flash > 0 ? a.white : a.paint);
      if (e.flash < 0) spr(c, a, "muzzle1", Math.round(e.x) + 8, Math.round(e.y) + 1, true);
    } else soldier(c, a, e, g);
  }

  const boss = g.boss;
  if (boss.awake) {
    const bx = Math.round(boss.x) - 2;
    const by = Math.round(boss.y + boss.h) - 52;
    if (boss.dead) {
      spr(c, a, "tankWreck", bx, by);
      if (g.status === "victory") spr(c, a, `flagHero${wave}`, bx + 40, by - 30);
    } else {
      const lit = boss.flash > 0 || (boss.state === "dying" && Math.floor(g.time * 20) % 2 === 0);
      const warn = boss.state === "charge" && boss.aim > 0 && Math.floor(g.time * 12) % 2 === 0;
      spr(c, a, `tank${Math.floor(boss.anim * 10) % 2}`, bx + (warn ? 1 : 0), by, false, 1, lit ? a.white : a.paint);
      if (boss.flash < 0) spr(c, a, "muzzle1", bx - 10, by + 16, true);
    }
  }

  if (!(p.inv > 0 && !p.dead && Math.floor(g.time * 14) % 2)) {
    const cx = Math.round(p.x + p.w / 2);
    const bottom = Math.round(p.y + p.h);
    if (p.dead) spr(c, a, "hero_dead", cx - 13, bottom - 18, p.face < 0);
    else {
      const f = Math.floor(p.anim * 10) % 4;
      const name = p.throwT > 0 ? "hero_throw" : !p.ground ? "hero_jump" : Math.abs(p.vx) > 1 ? (p.runT > 0.45 ? `hero_run${f}` : `hero_walk${f}`) : "hero_idle";
      spr(c, a, name, cx - 12, bottom - 25, p.face < 0);
      if (p.shootT > 0) spr(c, a, `muzzle${Math.floor(g.time * 30) % 2}`, p.face > 0 ? cx + 11 : cx - 21, bottom - 18, p.face < 0);
    }
  }

  for (const sh of g.shots) {
    const x = Math.round(sh.x) - 1;
    const y = Math.round(sh.y) - 1;
    if (sh.kind === "mortar") spr(c, a, "mark", Math.round(sh.tx) - 7, GROUND - 3, false, 1, Math.floor(g.time * 12) % 2 ? a.paint : a.white);
    spr(c, a, sh.kind, x, y, sh.kind === "bullet" && sh.vx < 0);
  }
  for (const b of g.booms) {
    const k = b.big ? 1.5 : 0.8;
    spr(c, a, `boom${Math.min(5, Math.floor(b.t / 0.07))}`, Math.round(b.x - 17 * k), Math.round(b.y - 17 * k), false, k);
  }
  for (const q of g.parts) {
    if (q.c === -1) spr(c, a, "spark", Math.round(q.x) - 3, Math.round(q.y) - 3);
    else rect(c, a, Math.round(q.x), Math.round(q.y), q.s, q.s, q.c);
  }
  for (const d of g.decor) {
    if (!d.fg || d.x < x0 || d.x > x1) continue;
    spr(c, a, d.spr, d.x, GROUND - a.frames[d.spr].h + 3);
  }
  c.restore();
  if (g.goT > 0 && Math.floor(g.time * 5) % 2 === 0) spr(c, a, "go", viewW - 34, GROUND - 92);
  c.restore();

  // Status line: lives, health, grenades, enemies defeated, score, and the boss's health.
  if (controls) {
    const hx = L.hud.l;
    const hy = L.hud.t;
    spr(c, a, "head", hx, hy);
    number(c, a, `x${Math.max(0, p.lives)}`, hx + 13, hy + 1);
    a.paint.setAlphaf(1);
    for (let i = 0; i < MAX_HP; i++) {
      a.paint.setAlphaf(i < p.hp ? 1 : 0.28);
      spr(c, a, "heart", hx + 32 + i * 10, hy + 1);
    }
    a.paint.setAlphaf(1);
    spr(c, a, "hudGrenade", hx + 1, hy + 13);
    number(c, a, `x${p.grenades}`, hx + 12, hy + 14);
    spr(c, a, "skull", hx + 36, hy + 14);
    number(c, a, `x${g.kills}`, hx + 46, hy + 14);
    const score = String(Math.min(999999, g.score)).padStart(6, "0");
    number(c, a, score, viewW - L.hud.r - 36, hy + 1);
    if (g.boss.awake && !g.boss.dead) {
      const w = Math.min(130, viewW - 110);
      const x = Math.round((viewW - w) / 2);
      const y = hy + 30;
      spr(c, a, "skull", x - 11, y - 3);
      rect(c, a, x - 1, y - 1, w + 2, 6, 0x14161f);
      rect(c, a, x, y, w, 4, 0x4a1c1a);
      const part = Math.max(0, g.boss.hp / g.boss.maxHp);
      rect(c, a, x, y, Math.round(w * part), 4, part < 0.5 ? 0xff9a1f : 0xe0402f);
      rect(c, a, x, y, Math.round(w * part), 1, 0xffd34a);
    }
  }
  c.restore();

  if (!controls) return;
  const button = (id: ButtonId, icon: string, flip = false) => {
    const r = L.btn[id];
    spr(c, a, held[id] ? "btnOn" : "btn", r.x, r.y, false, r.w / 32);
    const k = (r.w * 0.5) / 16;
    spr(c, a, icon, r.x + r.w / 2 - 8 * k, r.y + r.h / 2 - 8 * k, flip, k);
  };
  button("left", "ic_arrow");
  button("right", "ic_arrow", true);
  button("jump", "ic_jump");
  button("fire", "ic_fire");
  button("grenade", "ic_grenade");
  button("pause", "ic_pause");
}
