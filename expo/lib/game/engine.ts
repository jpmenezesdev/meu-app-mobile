/**
 * Mission 01 rules: movement, jumping, shots, grenades, enemies, vehicles, waves and the boss.
 * Pure logic in world pixels (no react-native), stepped at a fixed rate by the screen and by the tests.
 */
export const GROUND = 152;
export const BASE_H = 180;
export const BOSS_CAM = 3040;
export const MAX_HP = 5;
export const START_LIVES = 3;
export const START_GRENADES = 10;
export const BOSS_HP = 140;

const GRAV = 720;
const WALK = 58;
const RUN = 98;
const JUMP = 252;

export type Input = { left: boolean; right: boolean; jump: boolean; fire: boolean; grenade: boolean };
export type Status = "intro" | "play" | "bossDying" | "victory" | "gameover";
export type GameEvent = "shoot" | "eshoot" | "boom" | "bigboom" | "jump" | "hurt" | "hit" | "throw" | "cannon" | "boss" | "victory" | "gameover" | "go";

type Box = { x: number; y: number; w: number; h: number };
type Body = Box & { vx: number; vy: number; ground: boolean; blocked: boolean };
export type SolidKind = "crate" | "barrel" | "rock" | "sandbag";
export type Solid = Box & { kind: SolidKind; hp: number; dead: boolean; fuse: number };
export type Plat = { x: number; y: number; w: number; spr: string | null };
export type Decor = { x: number; spr: string; fg: boolean; anim: boolean };
export type EnemyType = "rifle" | "runner" | "jeep" | "boss";
export type Enemy = Body & {
  type: EnemyType;
  hp: number;
  maxHp: number;
  face: number;
  awake: boolean;
  hold: boolean;
  cool: number;
  aim: number;
  burst: number;
  state: string;
  t: number;
  anim: number;
  flash: number;
  dead: boolean;
  deadT: number;
  zone: number;
  stun: number;
  range: number;
  home: number;
  phase: number;
  adds: number;
};
export type Shot = { x: number; y: number; vx: number; vy: number; kind: "bullet" | "orb" | "shell" | "mortar" | "grenade"; mine: boolean; g: number; tx: number; dead: boolean };
export type Boom = { x: number; y: number; t: number; big: boolean };
export type Part = { x: number; y: number; vx: number; vy: number; t: number; life: number; c: number; s: number };
export type Player = Body & {
  face: number;
  hp: number;
  lives: number;
  grenades: number;
  inv: number;
  knock: number;
  cool: number;
  gcool: number;
  shootT: number;
  throwT: number;
  runT: number;
  anim: number;
  dead: boolean;
  deadT: number;
  jumpBuf: number;
  coyote: number;
  prevJump: boolean;
  prevGren: boolean;
};
type Wave = { t: number; list: [EnemyType, "L" | "R"][] };
type Zone = { x: number; waves: Wave[]; idx: number; t: number; done: boolean };

export type Game = {
  viewW: number;
  time: number;
  status: Status;
  cam: number;
  locked: boolean;
  zone: number;
  zones: Zone[];
  goT: number;
  endT: number;
  shake: number;
  score: number;
  kills: number;
  player: Player;
  enemies: Enemy[];
  boss: Enemy;
  solids: Solid[];
  plats: Plat[];
  decor: Decor[];
  shots: Shot[];
  booms: Boom[];
  parts: Part[];
  events: GameEvent[];
  seed: number;
  god: boolean;
};

const SIZES: Record<SolidKind, [number, number, number]> = { crate: [16, 16, 3], barrel: [12, 16, 1], rock: [28, 16, 1e9], sandbag: [26, 16, 1e9] };
const E_SIZE: Record<EnemyType, [number, number, number]> = { rifle: [10, 22, 2], runner: [10, 22, 1], jeep: [46, 26, 14], boss: [80, 50, BOSS_HP] };
const SCORE: Record<EnemyType, number> = { rifle: 100, runner: 150, jeep: 800, boss: 5000 };

function rnd(g: Game) {
  g.seed = (g.seed * 1664525 + 1013904223) >>> 0;
  return g.seed / 4294967296;
}

function makeEnemy(type: EnemyType, x: number, bottom: number, hold: boolean, zone: number): Enemy {
  const [w, h, hp] = E_SIZE[type];
  return {
    type, x, y: bottom - h, w, h, vx: 0, vy: 0, ground: false, blocked: false, hp, maxHp: hp, face: -1, awake: zone >= 0, hold,
    cool: 0.6 + (x % 7) * 0.12, aim: 0, burst: 0, state: type === "jeep" ? "drive" : "idle", t: 0, anim: 0, flash: 0, dead: false, deadT: 0,
    zone, stun: 0, range: 84 + (Math.floor(x) % 4) * 14, home: 0, phase: 0, adds: 0,
  };
}

function buildLevel(g: Game) {
  const solid = (kind: SolidKind, x: number, stack = 0) => {
    const [w, h, hp] = SIZES[kind];
    g.solids.push({ kind, x, y: GROUND - h * (stack + 1), w, h, hp, dead: false, fuse: -1 });
  };
  const foe = (type: EnemyType, x: number, hold = false, bottom = GROUND) => g.enemies.push(makeEnemy(type, x, bottom, hold, -1));
  const deco = (spr: string, x: number, fg = false, anim = false) => g.decor.push({ x, spr, fg, anim });
  const ledge = (x: number, up: number, w: number) => g.plats.push({ x, y: GROUND - up, w, spr: `ledge${w}` });
  const tower = (x: number) => {
    deco("tower", x);
    g.plats.push({ x: x + 1, y: GROUND - 41, w: 36, spr: null });
    foe("rifle", x + 14, true, GROUND - 41);
  };

  // Clearing: the first patrols
  deco("sign", 96);
  deco("bush0", 170, true);
  solid("crate", 300);
  foe("rifle", 400);
  foe("rifle", 480);
  deco("bush1", 520, true);
  solid("rock", 560);
  ledge(604, 38, 64);
  foe("rifle", 630, true, GROUND - 38);
  solid("crate", 690);
  solid("crate", 706);
  solid("crate", 706, 1);
  solid("barrel", 800);
  solid("barrel", 814);
  foe("rifle", 836, true);
  foe("rifle", 864);
  foe("runner", 910);
  deco("bush0", 950, true);

  // Outpost
  deco("tent", 1180);
  deco("tent", 1236);
  deco("flagRed", 1292, false, true);
  solid("sandbag", 1330);
  foe("rifle", 1364, true);
  solid("barrel", 1396);
  tower(1440);
  for (let i = 0; i < 4; i++) deco("fence", 1490 + i * 18);
  foe("runner", 1560);
  foe("runner", 1600);
  foe("jeep", 1720);
  deco("bush1", 1770, true);
  solid("crate", 1820);
  solid("crate", 1836);
  solid("crate", 1836, 1);
  ledge(1862, 34, 48);
  ledge(1926, 56, 48);
  deco("bunker", 1990);
  g.plats.push({ x: 1991, y: GROUND - 45, w: 74, spr: null });
  foe("rifle", 2030, true, GROUND - 45);
  solid("barrel", 2078);
  solid("barrel", 2092);
  foe("rifle", 2112);
  solid("sandbag", 2130);
  foe("rifle", 2164, true);

  // Base
  for (let i = 0; i < 5; i++) deco("fence", 2420 + i * 18);
  tower(2524);
  solid("sandbag", 2600);
  foe("rifle", 2634, true);
  solid("barrel", 2666);
  solid("crate", 2704);
  deco("tent", 2736);
  foe("runner", 2770);
  foe("runner", 2800);
  solid("rock", 2836);
  ledge(2872, 40, 80);
  foe("rifle", 2905, true, GROUND - 40);
  solid("barrel", 2926);
  solid("barrel", 2940);
  solid("sandbag", 2962);
  foe("rifle", 2996, true);
  deco("flagRed", 3016, false, true);
  deco("bush0", 2480, true);

  g.zones = [
    {
      x: 1010,
      idx: 0,
      t: 0,
      done: false,
      waves: [
        { t: 0.3, list: [["runner", "R"], ["rifle", "R"]] },
        { t: 3, list: [["runner", "L"], ["runner", "R"]] },
        { t: 6.5, list: [["rifle", "L"], ["rifle", "R"], ["runner", "R"]] },
      ],
    },
    {
      x: 2270,
      idx: 0,
      t: 0,
      done: false,
      waves: [
        { t: 0.3, list: [["rifle", "R"], ["rifle", "R"], ["runner", "L"]] },
        { t: 3.5, list: [["runner", "R"], ["runner", "R"], ["rifle", "L"]] },
        { t: 7.5, list: [["runner", "L"], ["rifle", "R"], ["rifle", "R"]] },
        { t: 11, list: [["jeep", "R"]] },
      ],
    },
  ];
}

export function createGame(viewW: number): Game {
  const g: Game = {
    viewW, time: 0, status: "intro", cam: 0, locked: false, zone: -1, zones: [], goT: 0, endT: 0, shake: 0, score: 0, kills: 0,
    player: {
      x: -16, y: GROUND - 22, w: 10, h: 22, vx: 0, vy: 0, ground: true, blocked: false, face: 1, hp: MAX_HP, lives: START_LIVES,
      grenades: START_GRENADES, inv: 0, knock: 0, cool: 0, gcool: 0, shootT: 0, throwT: 0, runT: 0, anim: 0, dead: false, deadT: 0,
      jumpBuf: 0, coyote: 0, prevJump: false, prevGren: false,
    },
    enemies: [], boss: makeEnemy("boss", BOSS_CAM + viewW + 30, GROUND, true, -1), solids: [], plats: [], decor: [], shots: [], booms: [],
    parts: [], events: [], seed: 1337, god: false,
  };
  g.boss.home = BOSS_CAM + viewW - 88;
  g.boss.state = "sleep";
  buildLevel(g);
  return g;
}

/** The visible width changed (rotation, a resized window): keep the boss arena inside it. */
export function resize(g: Game, viewW: number) {
  g.viewW = viewW;
  g.boss.home = BOSS_CAM + viewW - 88;
  if (!g.boss.awake) g.boss.x = BOSS_CAM + viewW + 30;
}

function overlap(a: Box, b: Box) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function moveBody(g: Game, b: Body, dt: number) {
  b.blocked = false;
  b.x += b.vx * dt;
  for (const s of g.solids) {
    if (s.dead || !overlap(b, s)) continue;
    if (b.vx > 0) b.x = s.x - b.w;
    else if (b.vx < 0) b.x = s.x + s.w;
    b.blocked = true;
  }
  b.vy = Math.min(600, b.vy + GRAV * dt);
  const prev = b.y + b.h;
  b.y += b.vy * dt;
  b.ground = false;
  for (const s of g.solids) {
    if (s.dead || !overlap(b, s)) continue;
    if (b.vy >= 0) {
      b.y = s.y - b.h;
      b.ground = true;
    } else b.y = s.y + s.h;
    b.vy = 0;
  }
  if (b.vy >= 0)
    for (const p of g.plats)
      if (prev <= p.y + 0.5 && b.y + b.h >= p.y && b.x + b.w > p.x && b.x < p.x + p.w) {
        b.y = p.y - b.h;
        b.vy = 0;
        b.ground = true;
      }
  if (b.y + b.h >= GROUND) {
    b.y = GROUND - b.h;
    b.vy = 0;
    b.ground = true;
  }
}

function debris(g: Game, x: number, y: number, n: number, c: number) {
  for (let i = 0; i < n && g.parts.length < 160; i++)
    g.parts.push({ x, y, vx: (rnd(g) - 0.5) * 160, vy: -40 - rnd(g) * 140, t: 0, life: 0.4 + rnd(g) * 0.5, c, s: rnd(g) > 0.5 ? 2 : 1 });
}

function dist(b: Box, x: number, y: number) {
  const dx = Math.max(b.x - x, 0, x - (b.x + b.w));
  const dy = Math.max(b.y - y, 0, y - (b.y + b.h));
  return Math.sqrt(dx * dx + dy * dy);
}

export function hurt(g: Game, dmg: number, fromX: number) {
  const p = g.player;
  if (g.god || p.dead || p.inv > 0 || (g.status !== "play" && g.status !== "bossDying")) return;
  p.hp -= dmg;
  p.inv = 1.3;
  p.knock = 0.22;
  p.vx = (p.x + p.w / 2 < fromX ? -1 : 1) * 95;
  p.vy = -130;
  g.shake = Math.max(g.shake, 4);
  g.events.push("hurt");
  if (p.hp <= 0) {
    p.hp = 0;
    p.dead = true;
    p.deadT = 0;
    p.lives -= 1;
  }
}

function kill(g: Game, e: Enemy) {
  if (e.dead) return;
  g.score += SCORE[e.type];
  g.kills += 1;
  if (e.type === "boss") {
    g.status = "bossDying";
    g.endT = 0;
    e.vx = 0;
    e.state = "dying";
    for (const o of g.enemies) if (!o.dead) damage(g, o, 999);
    for (const s of g.shots) if (!s.mine) s.dead = true;
    return;
  }
  e.dead = true;
  e.deadT = 0;
  if (e.type === "jeep") {
    blast(g, e.x + e.w / 2, e.y + e.h / 2, 30, 0, 0, true);
    debris(g, e.x + e.w / 2, e.y + 8, 14, 0x6f7d3c);
  } else {
    e.vx = -e.face * 45;
    e.vy = -130;
  }
}

export function damage(g: Game, e: Enemy, d: number) {
  if (e.dead || e.state === "dying") return;
  e.hp -= d;
  e.flash = 0.08;
  if (e.hp <= 0) kill(g, e);
}

export function blast(g: Game, x: number, y: number, r: number, dmgE: number, dmgP: number, big: boolean) {
  g.booms.push({ x, y, t: 0, big });
  g.shake = Math.max(g.shake, big ? 6 : 3);
  g.events.push(big ? "bigboom" : "boom");
  debris(g, x, y, big ? 10 : 5, 0xffd34a);
  if (dmgE > 0) {
    for (const e of g.enemies) if (e.awake && dist(e, x, y) <= r) damage(g, e, dmgE);
    if (g.boss.awake && dist(g.boss, x, y) <= r) damage(g, g.boss, dmgE);
  }
  for (const s of g.solids) {
    if (s.dead || dist(s, x, y) > r) continue;
    if (s.kind === "crate") breakCrate(g, s);
    else if (s.kind === "barrel" && s.fuse < 0) s.fuse = 0.12;
  }
  if (dmgP > 0 && dist(g.player, x, y) <= r) hurt(g, dmgP, x);
}

function breakCrate(g: Game, s: Solid) {
  s.dead = true;
  g.score += 20;
  debris(g, s.x + 8, s.y + 8, 8, 0xb98144);
}

function fire(g: Game, x: number, y: number, vx: number, vy: number, kind: Shot["kind"], mine: boolean, grav = 0, tx = 0) {
  g.shots.push({ x, y, vx, vy, kind, mine, g: grav, tx, dead: false });
}

function aimAt(g: Game, x: number, y: number, speed: number): [number, number] {
  const p = g.player;
  const dx = p.x + p.w / 2 - x;
  const dy = p.y + p.h / 2 - y;
  const d = Math.max(1, Math.sqrt(dx * dx + dy * dy));
  return [(dx / d) * speed, (dy / d) * speed];
}

function stepPlayer(g: Game, inp: Input, dt: number) {
  const p = g.player;
  p.anim += dt;
  p.inv = Math.max(0, p.inv - dt);
  p.cool -= dt;
  p.gcool -= dt;
  p.shootT -= dt;
  p.throwT -= dt;
  if (p.dead) {
    p.deadT += dt;
    p.vx *= 0.9;
    moveBody(g, p, dt);
    if (p.deadT > 1.5) {
      if (p.lives > 0) {
        p.dead = false;
        p.hp = MAX_HP;
        p.inv = 2.6;
        p.grenades = Math.max(p.grenades, 5);
        p.y = -30;
        p.vy = 0;
        p.vx = 0;
      } else if (g.status !== "gameover") {
        g.status = "gameover";
        g.events.push("gameover");
      }
    }
    return;
  }
  const intro = g.status === "intro";
  const over = g.status === "victory";
  const dir = intro ? 1 : over ? 0 : (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
  if (p.knock > 0) p.knock -= dt;
  else {
    if (dir !== 0) {
      p.face = dir;
      p.runT += dt;
    } else p.runT = 0;
    p.vx = dir * (p.runT > 0.45 ? RUN : WALK);
  }
  const jump = !intro && !over && inp.jump;
  if (jump && !p.prevJump) p.jumpBuf = 0.12;
  p.prevJump = jump;
  p.jumpBuf -= dt;
  p.coyote = p.ground ? 0.08 : p.coyote - dt;
  if (p.jumpBuf > 0 && p.coyote > 0) {
    p.vy = -JUMP;
    p.jumpBuf = 0;
    p.coyote = 0;
    g.events.push("jump");
  }
  if (!jump && p.vy < -90) p.vy = -90;
  moveBody(g, p, dt);
  const minX = g.cam + 2;
  const maxX = g.cam + g.viewW - p.w - 2;
  if (p.x < minX && !intro) p.x = minX;
  if (p.x > maxX) p.x = maxX;
  if (intro) {
    if (p.x >= 34) g.status = "play";
    return;
  }
  if (over) return;
  if (inp.fire && p.cool <= 0) {
    p.cool = 0.13;
    p.shootT = 0.08;
    fire(g, p.face > 0 ? p.x + p.w / 2 : p.x + p.w / 2 - 6, p.y + p.h - 15, p.face * 270, 0, "bullet", true);
    g.events.push("shoot");
  }
  if (inp.grenade && !p.prevGren && p.grenades > 0 && p.gcool <= 0) {
    p.grenades -= 1;
    p.gcool = 0.45;
    p.throwT = 0.25;
    fire(g, p.x + p.w / 2 - 3, p.y - 2, p.face * 125 + p.vx * 0.4, -190, "grenade", true, 520);
    g.events.push("throw");
  }
  p.prevGren = inp.grenade;
}

function stepZones(g: Game, dt: number) {
  const p = g.player;
  if (g.zone < 0) {
    const i = g.zones.findIndex((z) => !z.done && p.x > z.x);
    if (i >= 0) {
      g.zone = i;
      g.locked = true;
    }
  } else {
    const z = g.zones[g.zone];
    z.t += dt;
    while (z.idx < z.waves.length && z.t >= z.waves[z.idx].t) {
      z.waves[z.idx].list.forEach(([type, side], k) => {
        const e = makeEnemy(type, side === "L" ? g.cam - 16 - k * 14 : g.cam + g.viewW + 6 + k * 16, GROUND, false, g.zone);
        e.face = side === "L" ? 1 : -1;
        g.enemies.push(e);
      });
      z.idx += 1;
    }
    if (z.idx >= z.waves.length && !g.enemies.some((e) => e.zone === g.zone && !e.dead)) {
      z.done = true;
      g.zone = -1;
      g.locked = false;
      g.goT = 2.6;
      g.events.push("go");
    }
  }
  const boss = g.boss;
  if (!boss.awake && g.cam >= BOSS_CAM - 0.5) {
    boss.awake = true;
    boss.state = "enter";
    g.locked = true;
    g.events.push("boss");
  }
}

function stepSoldier(g: Game, e: Enemy, dt: number) {
  const p = g.player;
  const dx = p.x + p.w / 2 - (e.x + e.w / 2);
  const far = Math.abs(dx);
  const inView = e.x > g.cam - 4 && e.x + e.w < g.cam + g.viewW + 4;
  e.face = dx >= 0 ? 1 : -1;
  if (e.stun > 0) {
    e.stun -= dt;
    e.vx = -e.face * 30;
  } else if (e.type === "runner") {
    e.vx = p.dead ? 0 : e.face * 74;
    if (!p.dead && overlap(e, p)) {
      hurt(g, 1, e.x + e.w / 2);
      e.stun = 0.7;
    }
  } else {
    e.vx = e.hold || far <= e.range || p.dead ? 0 : e.face * 40;
    if (!inView && !e.hold) e.vx = e.face * 60;
    if (e.aim > 0) {
      e.aim -= dt;
      e.vx = 0;
      if (e.aim <= 0) {
        const mx = e.face > 0 ? e.x + e.w + 4 : e.x - 9;
        const my = e.y + e.h - 16;
        const high = Math.abs(p.y + p.h - (e.y + e.h)) > 12;
        const [vx, vy] = high ? aimAt(g, mx, my, 100) : [e.face * 100, 0];
        fire(g, mx, my, vx, vy, "orb", false);
        e.flash = -0.08;
        g.events.push("eshoot");
        e.cool = 1.5 + rnd(g) * 1.0;
      }
    } else {
      e.cool -= dt;
      if (e.cool <= 0 && inView && !p.dead && far < 230 && e.vx === 0) {
        e.aim = 0.38;
        e.cool = 9;
      }
    }
  }
  if (e.blocked && e.ground && e.vx !== 0) e.vy = -235;
  if (e.vx !== 0) e.anim += dt;
  moveBody(g, e, dt);
}

function stepJeep(g: Game, e: Enemy, dt: number) {
  const p = g.player;
  const gap = e.x - (p.x + p.w);
  e.vx = gap > 120 ? -66 : gap < 64 && e.x + e.w < g.cam + g.viewW - 4 ? 46 : 0;
  if (e.vx !== 0) e.anim += dt;
  e.x += e.vx * dt;
  e.y = GROUND - e.h;
  e.cool -= dt;
  if (e.burst > 0 && e.cool <= 0) {
    const [vx, vy] = aimAt(g, e.x - 4, e.y + 6, 112);
    fire(g, e.x - 4, e.y + 4, Math.min(vx, -40), vy, "orb", false);
    e.flash = -0.08;
    g.events.push("eshoot");
    e.burst -= 1;
    e.cool = e.burst > 0 ? 0.14 : 2.2;
  } else if (e.burst === 0 && e.cool <= 0 && gap < 190 && !p.dead) e.burst = 3;
  if (overlap(e, p)) hurt(g, 1, e.x + e.w / 2);
}

function stepBoss(g: Game, e: Enemy, dt: number) {
  const p = g.player;
  const rage = e.hp < e.maxHp / 2;
  if (e.state === "dying" || e.state === "sleep") return;
  if (e.adds === 0 && rage) {
    e.adds = 1;
    for (let k = 0; k < 2; k++) g.enemies.push(makeEnemy("runner", g.cam - 16 - k * 16, GROUND, false, 9));
  } else if (e.adds === 1 && e.hp < e.maxHp / 4) {
    e.adds = 2;
    g.enemies.push(makeEnemy("runner", g.cam - 16, GROUND, false, 9), makeEnemy("rifle", g.cam - 34, GROUND, false, 9));
  }
  if (e.state === "enter") {
    e.vx = -44;
    if (e.x <= e.home) {
      e.x = e.home;
      e.state = "idle";
      e.t = 1;
    }
  } else if (e.state === "idle") {
    e.vx = 0;
    e.t -= dt;
    if (e.t <= 0 && !p.dead) {
      const next = ["cannon", "mortar", "cannon", "charge"][e.phase % 4];
      e.phase += 1;
      e.state = next;
      e.burst = next === "cannon" ? (rage ? 3 : 2) : 1;
      e.aim = next === "charge" ? 0.7 : 0.55;
    }
  } else if (e.state === "cannon" || e.state === "mortar") {
    e.aim -= dt;
    if (e.aim <= 0) {
      if (e.state === "cannon") {
        const [vx, vy] = aimAt(g, e.x - 2, e.y + 19, 175);
        fire(g, e.x - 6, e.y + 17, Math.min(vx, -60), Math.max(vy, 10), "shell", false);
      } else {
        const n = rage ? 4 : 3;
        for (let k = 0; k < n; k++) {
          const tx = Math.max(g.cam + 10, Math.min(e.x - 14, p.x + p.w / 2 + (k - (n - 1) / 2) * 34));
          const x0 = e.x + 62;
          const y0 = e.y + 2;
          const vy0 = -(250 + k * 22);
          const t = (-vy0 + Math.sqrt(vy0 * vy0 + 2 * 500 * (GROUND - y0))) / 500;
          fire(g, x0, y0, (tx - x0) / t, vy0, "mortar", false, 500, tx);
        }
      }
      e.flash = -0.1;
      g.shake = Math.max(g.shake, 2);
      g.events.push("cannon");
      e.burst -= 1;
      if (e.burst > 0) e.aim = 0.5;
      else {
        e.state = "idle";
        e.t = rage ? 0.6 : 1.1;
      }
    }
  } else if (e.state === "charge") {
    if (e.aim > 0) {
      e.aim -= dt;
      e.vx = 0;
      e.t = 0;
    } else {
      e.vx = -118;
      e.t += dt;
      if (e.x <= g.cam + 50 || e.t > 1.6) e.state = "return";
    }
  } else if (e.state === "return") {
    e.vx = 58;
    if (e.x >= e.home) {
      e.x = e.home;
      e.state = "idle";
      e.t = rage ? 0.5 : 0.9;
    }
  }
  if (e.vx !== 0) e.anim += dt;
  e.x += e.vx * dt;
  e.y = GROUND - e.h;
  if (overlap(e, p)) hurt(g, 2, e.x + e.w / 2);
}

const SHOT_BOX: Record<Shot["kind"], [number, number]> = { bullet: [6, 2], orb: [5, 5], shell: [8, 5], mortar: [6, 6], grenade: [6, 6] };

function stepShots(g: Game, dt: number) {
  const p = g.player;
  for (const s of g.shots) {
    if (s.dead) continue;
    s.vy += s.g * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    const [w, h] = SHOT_BOX[s.kind];
    const box = { x: s.x, y: s.y, w, h };
    const cx = s.x + w / 2;
    const cy = s.y + h / 2;
    const explode = () => {
      s.dead = true;
      if (s.kind === "grenade") blast(g, cx, cy, 30, 6, 0, true);
      else if (s.kind === "shell") blast(g, cx, cy, 16, 0, 2, false);
      else if (s.kind === "mortar") blast(g, cx, cy, 20, 0, 2, false);
    };
    if (s.x < g.cam - 30 || s.x > g.cam + g.viewW + 30 || s.y < -200) {
      s.dead = true;
      continue;
    }
    if (s.y + h >= GROUND) {
      if (s.kind === "bullet" || s.kind === "orb") {
        s.dead = true;
        g.parts.push({ x: cx, y: GROUND - 1, vx: 0, vy: -20, t: 0, life: 0.15, c: 0xffd34a, s: 1 });
      } else explode();
      continue;
    }
    const hit = g.solids.find((o) => !o.dead && overlap(box, o));
    if (hit) {
      if (s.kind === "bullet" || s.kind === "orb") {
        s.dead = true;
        g.parts.push({ x: cx, y: cy, vx: 0, vy: 0, t: 0, life: 0.12, c: -1, s: 1 });
        if (s.mine) {
          g.events.push("hit");
          if (hit.kind === "crate" && --hit.hp <= 0) breakCrate(g, hit);
          if (hit.kind === "barrel" && hit.fuse < 0) hit.fuse = 0.02;
        }
      } else explode();
      continue;
    }
    if (s.mine) {
      const foes = g.boss.awake ? [...g.enemies, g.boss] : g.enemies;
      const e = foes.find((o) => o.awake && !o.dead && o.state !== "dying" && overlap(box, o));
      if (e) {
        if (s.kind === "grenade") explode();
        else {
          s.dead = true;
          damage(g, e, 1);
          g.events.push("hit");
          g.parts.push({ x: cx, y: cy, vx: 0, vy: 0, t: 0, life: 0.12, c: -1, s: 1 });
        }
      }
    } else if (!p.dead && overlap(box, p)) {
      if (s.kind === "orb") {
        s.dead = true;
        hurt(g, 1, cx - s.vx);
      } else explode();
    }
  }
  g.shots = g.shots.filter((s) => !s.dead);
}

export function step(g: Game, inp: Input, dt: number) {
  g.time += dt;
  g.shake = Math.max(0, g.shake - dt * 14);
  g.goT = Math.max(0, g.goT - dt);
  if (g.status !== "gameover") stepPlayer(g, inp, dt);
  const live = g.status === "play" || g.status === "intro";
  if (live) stepZones(g, dt);
  const p = g.player;

  for (const s of g.solids)
    if (!s.dead && s.fuse >= 0) {
      s.fuse -= dt;
      if (s.fuse <= 0) {
        s.dead = true;
        g.score += 50;
        blast(g, s.x + s.w / 2, s.y + s.h / 2, 36, 5, 2, true);
      }
    }

  for (const e of g.enemies) {
    e.flash = e.flash > 0 ? Math.max(0, e.flash - dt) : Math.min(0, e.flash + dt);
    if (e.dead) {
      e.deadT += dt;
      if (e.type !== "jeep") {
        e.vx *= 0.94;
        moveBody(g, e, dt);
      }
      continue;
    }
    if (!e.awake) {
      if (e.x < g.cam + g.viewW + 12) e.awake = true;
      else continue;
    }
    if (g.status === "victory") continue;
    if (e.type === "jeep") stepJeep(g, e, dt);
    else stepSoldier(g, e, dt);
  }
  g.enemies = g.enemies.filter((e) => !(e.dead && e.deadT > (e.type === "jeep" ? 0.1 : 1.3)) && !(e.zone < 0 && e.x < g.cam - 70));

  const boss = g.boss;
  boss.flash = boss.flash > 0 ? Math.max(0, boss.flash - dt) : Math.min(0, boss.flash + dt);
  if (boss.awake && live) stepBoss(g, boss, dt);
  if (g.status === "bossDying") {
    const before = g.endT;
    g.endT += dt;
    if (!boss.dead) {
      if (Math.floor(g.endT / 0.14) !== Math.floor(before / 0.14))
        blast(g, boss.x + rnd(g) * boss.w, boss.y + rnd(g) * boss.h, 0, 0, 0, rnd(g) > 0.6);
      if (g.endT > 2.6) {
        boss.dead = true;
        blast(g, boss.x + 40, boss.y + 24, 0, 0, 0, true);
        g.shake = 8;
      }
    } else if (g.endT > 4) {
      g.status = "victory";
      g.score += p.lives * 1000;
      g.events.push("victory");
    }
  }

  stepShots(g, dt);
  for (const b of g.booms) b.t += dt;
  g.booms = g.booms.filter((b) => b.t < 0.42);
  for (const q of g.parts) {
    q.t += dt;
    if (q.c !== -1) q.vy += 420 * dt;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
  }
  g.parts = g.parts.filter((q) => q.t < q.life && q.y < GROUND + 2);

  if (!g.locked) {
    const target = Math.min(BOSS_CAM, p.x + p.w / 2 - g.viewW * 0.38);
    if (target > g.cam) g.cam += (target - g.cam) * Math.min(1, dt * 9);
  }
}
