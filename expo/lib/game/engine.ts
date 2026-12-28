/**
 * Mission rules: movement, jumping, shots, grenades, enemies, vehicles, waves and the boss.
 * Pure logic in world pixels (no react-native), stepped at a fixed rate by the screen and by the tests.
 */
export const GROUND = 152;
export const BASE_H = 180;
export const BOSS_CAM = 3040;
export const MAX_HP = 5;
export const START_LIVES = 3;
export const START_GRENADES = 10;
export const MAX_GRENADES = 20;
export const MAX_LIVES = 5;
export const BOSS_HP = 140;

const GRAV = 720;
const WALK = 58;
const RUN = 98;
const JUMP = 252;

export type Input = { left: boolean; right: boolean; jump: boolean; fire: boolean; grenade: boolean };
export type Status = "intro" | "play" | "bossDying" | "victory" | "gameover";
export type GameEvent = "pick" | "shoot" | "eshoot" | "boom" | "bigboom" | "jump" | "hurt" | "hit" | "throw" | "cannon" | "boss" | "victory" | "gameover" | "go";

type Box = { x: number; y: number; w: number; h: number };
type Body = Box & { vx: number; vy: number; ground: boolean; blocked: boolean };
export type SolidKind = "crate" | "barrel" | "rock" | "sandbag";
export type Solid = Box & { kind: SolidKind; hp: number; dead: boolean; fuse: number };
export type Plat = { x: number; y: number; w: number; spr: string | null };
export type Decor = { x: number; spr: string; fg: boolean; anim: boolean };
export type EnemyType = "rifle" | "runner" | "grenadier" | "drone" | "jeep" | "boss";
export type BossKind = "tank" | "heli" | "mech";
export type Mission = { name: string; theme: number; boss: BossKind; art: string; bossHp: number; diff: number; phases: string[]; adds: EnemyType[][] };

/** The campaign, in order. Each mission has its own scenery, layout, enemy mix, difficulty and boss. */
export const MISSIONS: Mission[] = [
  { name: "INVASÃO NA SELVA", theme: 0, boss: "tank", art: "tank", bossHp: BOSS_HP, diff: 1, phases: ["cannon", "mortar", "cannon", "charge"], adds: [["runner", "runner"], ["runner", "rifle"]] },
  { name: "TEMPESTADE NO DESERTO", theme: 1, boss: "tank", art: "tankD", bossHp: 180, diff: 1.12, phases: ["mortar", "cannon", "charge", "cannon"], adds: [["runner", "grenadier"], ["runner", "runner", "rifle"]] },
  { name: "PICO GELADO", theme: 2, boss: "heli", art: "heli", bossHp: 150, diff: 1.24, phases: ["gun", "rocket", "bombs"], adds: [["runner", "runner"], ["drone", "runner"]] },
  { name: "FORTALEZA FINAL", theme: 3, boss: "mech", art: "mech", bossHp: 240, diff: 1.36, phases: ["cannon", "charge", "mortar", "cannon", "mortar", "charge"], adds: [["drone", "runner"], ["drone", "grenadier", "runner"]] },
];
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
export type Shot = { x: number; y: number; vx: number; vy: number; kind: "bullet" | "orb" | "shell" | "mortar" | "bomb" | "grenade"; mine: boolean; g: number; tx: number; dead: boolean };
export type Pickup = { x: number; y: number; kind: "med" | "ammo"; t: number; dead: boolean };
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
  mission: number;
  diff: number;
  picks: Pickup[];
  crates: number;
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
const E_SIZE: Record<EnemyType, [number, number, number]> = { rifle: [10, 22, 2], runner: [10, 22, 1], grenadier: [10, 22, 3], drone: [14, 10, 2], jeep: [46, 26, 14], boss: [80, 50, BOSS_HP] };
const SCORE: Record<EnemyType, number> = { rifle: 100, runner: 150, grenadier: 200, drone: 200, jeep: 800, boss: 5000 };

function rnd(g: Game) {
  g.seed = (g.seed * 1664525 + 1013904223) >>> 0;
  return g.seed / 4294967296;
}

function makeEnemy(type: EnemyType, x: number, bottom: number, hold: boolean, zone: number): Enemy {
  const [w, h, hp] = E_SIZE[type];
  return {
    type, x, y: bottom - h, w, h, vx: 0, vy: 0, ground: false, blocked: false, hp, maxHp: hp, face: -1, awake: zone >= 0, hold,
    cool: 0.6 + (x % 7) * 0.12, aim: 0, burst: 0, state: type === "jeep" ? "drive" : "idle", t: 0, anim: 0, flash: 0, dead: false, deadT: 0,
    zone, stun: 0, range: (type === "grenadier" ? 120 : 84) + (Math.floor(x) % 4) * 14, home: type === "drone" ? Math.abs(x) % 6 : 0, phase: 0, adds: 0,
  };
}

const CODES: Record<string, EnemyType> = { r: "rifle", n: "runner", g: "grenadier", d: "drone", j: "jeep" };
const machine = (e: Enemy) => e.type === "jeep" || e.type === "drone";

function buildLevel(g: Game) {
  const theme = MISSIONS[g.mission].theme;
  const solid = (kind: SolidKind, x: number, stack = 0) => {
    const [w, h, hp] = SIZES[kind];
    g.solids.push({ kind, x, y: GROUND - h * (stack + 1), w, h, hp, dead: false, fuse: -1 });
  };
  const foe = (type: EnemyType, x: number, hold = false, bottom = GROUND) => g.enemies.push(makeEnemy(type, x, bottom, hold, -1));
  const deco = (spr: string, x: number, fg = false, anim = false) => g.decor.push({ x, spr: spr.startsWith("bush") ? `${spr}_${theme}` : spr, fg, anim });
  const ledge = (x: number, up: number, w: number) => g.plats.push({ x, y: GROUND - up, w, spr: `ledge${w}_${theme}` });
  const tower = (x: number) => {
    deco("tower", x);
    g.plats.push({ x: x + 1, y: GROUND - 41, w: 36, spr: null });
    foe("rifle", x + 14, true, GROUND - 41);
  };
  const bunker = (x: number) => {
    deco("bunker", x);
    g.plats.push({ x: x + 1, y: GROUND - 45, w: 74, spr: null });
    foe("rifle", x + 40, true, GROUND - 45);
  };
  const post = (x: number, type: EnemyType = "rifle") => {
    solid("sandbag", x);
    foe(type, x + 34, true);
  };
  const fences = (x: number, n: number) => {
    for (let i = 0; i < n; i++) deco("fence", x + i * 18);
  };
  /** A stretch where the screen locks until every wave is beaten: "rR nL" is a rifleman from the right and a runner from the left. */
  const zone = (x: number, waves: [number, string][]) =>
    g.zones.push({ x, idx: 0, t: 0, done: false, waves: waves.map(([t, list]) => ({ t, list: list.split(" ").map((c) => [CODES[c[0]], c[1]] as [EnemyType, "L" | "R"]) })) });

  if (g.mission === 1) {
    // Desert: grenadiers and jeeps
    deco("sign", 96);
    deco("bush1", 150, true);
    solid("rock", 280);
    foe("rifle", 360);
    foe("grenadier", 430);
    solid("crate", 500);
    solid("crate", 516);
    solid("crate", 516, 1);
    foe("runner", 580);
    foe("runner", 620);
    ledge(660, 36, 48);
    foe("rifle", 676, true, GROUND - 36);
    ledge(724, 58, 64);
    post(800, "grenadier");
    solid("barrel", 866);
    solid("barrel", 880);
    deco("bush0", 915);
    foe("jeep", 980);
    zone(1040, [[0.3, "nR gR"], [3, "nL nL rR"], [7, "gL rR nR"], [10.5, "jR"]]);
    deco("tent", 1230);
    deco("tent", 1286);
    deco("flagRed", 1340, false, true);
    tower(1390);
    post(1450);
    fences(1520, 4);
    foe("runner", 1620);
    foe("runner", 1650);
    foe("grenadier", 1700);
    deco("bush0", 1725);
    solid("crate", 1760);
    solid("crate", 1776);
    solid("crate", 1776, 1);
    solid("barrel", 1800);
    bunker(1850);
    solid("barrel", 1940);
    solid("barrel", 1954);
    post(1976, "grenadier");
    foe("jeep", 2110);
    deco("bush1", 2120, true);
    ledge(2150, 34, 48);
    ledge(2208, 56, 80);
    foe("rifle", 2240, true, GROUND - 56);
    zone(2300, [[0.3, "gR nR nL"], [3.5, "rR rL nR"], [7, "gL gR nR"], [11, "jR"], [13, "nL nL"]]);
    fences(2440, 5);
    deco("bush0", 2500);
    tower(2540);
    post(2610, "grenadier");
    solid("barrel", 2676);
    solid("crate", 2710);
    deco("tent", 2740);
    foe("runner", 2790);
    foe("runner", 2815);
    foe("rifle", 2850);
    solid("rock", 2876);
    ledge(2912, 40, 64);
    foe("grenadier", 2938, true, GROUND - 40);
    post(2962);
    deco("flagRed", 3016, false, true);
    return;
  }
  if (g.mission === 2) {
    // Snow peak: drones
    deco("sign", 96);
    deco("bush0", 180, true);
    solid("crate", 290);
    foe("drone", 390);
    foe("rifle", 440);
    foe("runner", 510);
    solid("rock", 540);
    ledge(584, 38, 64);
    foe("grenadier", 610, true, GROUND - 38);
    solid("crate", 680);
    solid("crate", 696);
    solid("crate", 696, 1);
    foe("drone", 770);
    foe("rifle", 810);
    post(850);
    solid("barrel", 916);
    solid("barrel", 930);
    deco("bush1", 940, true);
    foe("runner", 970);
    foe("runner", 1000);
    zone(1040, [[0.3, "dR rR"], [3, "nL nR dL"], [7, "gR rL dR"], [11, "nL nR nR"]]);
    deco("tent", 1220);
    deco("flagRed", 1276, false, true);
    tower(1320);
    fences(1370, 3);
    foe("grenadier", 1460);
    foe("drone", 1510);
    solid("crate", 1560);
    solid("barrel", 1580);
    solid("barrel", 1594);
    ledge(1630, 34, 48);
    ledge(1690, 58, 48);
    foe("rifle", 1706, true, GROUND - 58);
    ledge(1750, 34, 48);
    deco("bush0", 1800, true);
    foe("jeep", 1880);
    bunker(1940);
    post(2030, "grenadier");
    foe("drone", 2110);
    foe("runner", 2150);
    foe("runner", 2180);
    solid("rock", 2206);
    zone(2290, [[0.3, "dR dL"], [3.5, "rR gR nL"], [7.5, "dR nR nL"], [11, "jR"], [13, "dL gR"]]);
    fences(2430, 5);
    tower(2530);
    post(2600);
    solid("barrel", 2666);
    foe("drone", 2710);
    solid("crate", 2730);
    solid("crate", 2746);
    deco("bush1", 2765, true);
    foe("runner", 2795);
    foe("grenadier", 2835);
    ledge(2870, 40, 80);
    foe("rifle", 2900, true, GROUND - 40);
    solid("barrel", 2936);
    post(2962, "grenadier");
    deco("flagRed", 3016, false, true);
    return;
  }
  if (g.mission === 3) {
    // Fortress: everything at once
    deco("sign", 96);
    deco("bush0", 190);
    post(260);
    solid("barrel", 326);
    foe("drone", 390);
    tower(430);
    foe("runner", 520);
    foe("runner", 550);
    foe("grenadier", 600);
    solid("crate", 640);
    solid("crate", 656);
    solid("crate", 656, 1);
    solid("crate", 672);
    bunker(720);
    solid("barrel", 812);
    solid("barrel", 826);
    foe("rifle", 856);
    deco("bush1", 890, true);
    foe("jeep", 960);
    zone(1050, [[0.3, "rR rR nL"], [3, "dR dL"], [6.5, "gR gL nR"], [10, "jR"], [12.5, "nL nL rR"]]);
    fences(1240, 4);
    tower(1330);
    post(1400, "grenadier");
    foe("drone", 1490);
    ledge(1524, 36, 64);
    foe("rifle", 1548, true, GROUND - 36);
    ledge(1600, 58, 64);
    foe("grenadier", 1624, true, GROUND - 58);
    solid("barrel", 1684);
    solid("barrel", 1698);
    solid("crate", 1724);
    deco("bush0", 1745);
    foe("runner", 1770);
    foe("runner", 1800);
    foe("runner", 1830);
    bunker(1870);
    post(1960);
    foe("jeep", 2090);
    foe("drone", 2130);
    deco("bush1", 2150, true);
    solid("rock", 2196);
    zone(2290, [[0.3, "dR dL nR"], [3.5, "gR rL rR"], [7, "nL nR nR dL"], [10.5, "jR"], [12.5, "gL gR"], [15, "jR"]]);
    fences(2440, 5);
    tower(2540);
    post(2610, "grenadier");
    solid("barrel", 2676);
    solid("barrel", 2690);
    foe("drone", 2726);
    solid("crate", 2750);
    solid("crate", 2766);
    solid("crate", 2766, 1);
    foe("runner", 2800);
    foe("runner", 2826);
    ledge(2860, 40, 80);
    foe("rifle", 2884, true, GROUND - 40);
    foe("grenadier", 2916, true, GROUND - 40);
    post(2962);
    deco("flagRed", 3016, false, true);
    return;
  }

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

  zone(1010, [[0.3, "nR rR"], [3, "nL nR"], [6.5, "rL rR nR"]]);
  zone(2270, [[0.3, "rR rR nL"], [3.5, "nR nR rL"], [7.5, "nL rR rR"], [11, "jR"]]);
}

export type Carry = { score: number; lives: number };

/** Starts a mission. `carry` is what the soldier brings from the mission before: the score, and the lives left plus one. */
export function createGame(viewW: number, mission = 0, carry?: Carry): Game {
  const m = MISSIONS[mission];
  const g: Game = {
    mission, diff: m.diff, picks: [], crates: 0,
    viewW, time: 0, status: "intro", cam: 0, locked: false, zone: -1, zones: [], goT: 0, endT: 0, shake: 0, score: carry ? carry.score : 0, kills: 0,
    player: {
      x: -16, y: GROUND - 22, w: 10, h: 22, vx: 0, vy: 0, ground: true, blocked: false, face: 1, hp: MAX_HP,
      lives: carry ? Math.min(MAX_LIVES, carry.lives + 1) : START_LIVES,
      grenades: START_GRENADES, inv: 0, knock: 0, cool: 0, gcool: 0, shootT: 0, throwT: 0, runT: 0, anim: 0, dead: false, deadT: 0,
      jumpBuf: 0, coyote: 0, prevJump: false, prevGren: false,
    },
    enemies: [], boss: makeEnemy("boss", BOSS_CAM + viewW + 30, GROUND, true, -1), solids: [], plats: [], decor: [], shots: [], booms: [],
    parts: [], events: [], seed: 1337, god: false,
  };
  g.boss.hp = g.boss.maxHp = m.bossHp;
  if (m.boss === "heli") {
    g.boss.w = 72;
    g.boss.h = 26;
    g.boss.y = GROUND - 8 - 26;
  }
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
  } else if (e.type === "drone") {
    blast(g, e.x + e.w / 2, e.y + e.h / 2, 0, 0, 0, false);
    debris(g, e.x + e.w / 2, e.y + 4, 6, 0x9aa3ad);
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
  // Every other crate hides supplies: grenades first, then a medkit.
  g.crates += 1;
  if (g.crates % 2) g.picks.push({ x: s.x + 3, y: s.y + 3, kind: g.crates % 4 === 1 ? "ammo" : "med", t: 0, dead: false });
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
    e.vx = p.dead ? 0 : e.face * (74 + (g.diff - 1) * 40);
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
      if (e.aim <= 0 && e.type === "grenadier") {
        // Lobs a bomb at where the soldier stands; a mark on the ground shows where it lands.
        const x0 = e.x + e.w / 2 - 3;
        const y0 = e.y - 4;
        const vy0 = -210;
        const t = (-vy0 + Math.sqrt(vy0 * vy0 + 2 * 500 * (GROUND - y0))) / 500;
        const tx = p.x + p.w / 2;
        fire(g, x0, y0, (tx - 3 - x0) / t, vy0, "bomb", false, 500, tx);
        g.events.push("throw");
        e.cool = (2.3 + rnd(g)) / g.diff;
      } else if (e.aim <= 0) {
        const mx = e.face > 0 ? e.x + e.w + 4 : e.x - 9;
        const my = e.y + e.h - 16;
        const high = Math.abs(p.y + p.h - (e.y + e.h)) > 12;
        const speed = 100 * g.diff;
        const [vx, vy] = high ? aimAt(g, mx, my, speed) : [e.face * speed, 0];
        fire(g, mx, my, vx, vy, "orb", false);
        e.flash = -0.08;
        g.events.push("eshoot");
        e.cool = (1.5 + rnd(g) * 1.0) / g.diff;
      }
    } else {
      e.cool -= dt;
      if (e.cool <= 0 && inView && !p.dead && far < 230 && e.vx === 0) {
        e.aim = e.type === "grenadier" ? 0.55 : 0.38;
        e.cool = 9;
      }
    }
  }
  if (e.blocked && e.ground && e.vx !== 0) e.vy = -235;
  if (e.vx !== 0) e.anim += dt;
  moveBody(g, e, dt);
}

/** A drone bobs up and down beside the soldier, low enough to shoot at the bottom of each dip. */
function stepDrone(g: Game, e: Enemy, dt: number) {
  const p = g.player;
  e.t += dt;
  e.anim += dt;
  const dx = p.x + p.w / 2 - (e.x + e.w / 2);
  if (Math.abs(dx) > 8) e.face = dx >= 0 ? 1 : -1;
  if (e.stun > 0) {
    e.stun -= dt;
    e.vx = -e.face * 50;
  } else {
    const gap = p.x + p.w / 2 - e.face * 64 - e.w / 2 - e.x;
    e.vx = p.dead || Math.abs(gap) < 4 ? 0 : Math.sign(gap) * 62;
  }
  e.x += e.vx * dt;
  e.y = GROUND - 34 + Math.sin(e.t * 2.4 + e.home) * 16;
  e.cool -= dt;
  const inView = e.x > g.cam - 4 && e.x + e.w < g.cam + g.viewW + 4;
  if (e.cool <= 0 && inView && !p.dead) {
    const [vx, vy] = aimAt(g, e.x + e.w / 2, e.y + e.h, 92 * g.diff);
    fire(g, e.x + e.w / 2 - 2, e.y + e.h - 2, vx, vy, "orb", false);
    g.events.push("eshoot");
    e.cool = (2.4 + rnd(g)) / g.diff;
  }
  if (!p.dead && overlap(e, p)) {
    hurt(g, 1, e.x + e.w / 2);
    e.stun = 0.8;
  }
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
    e.cool = e.burst > 0 ? 0.14 : 2.2 / g.diff;
  } else if (e.burst === 0 && e.cool <= 0 && gap < 190 && !p.dead) e.burst = 3;
  if (overlap(e, p)) hurt(g, 1, e.x + e.w / 2);
}

/** The helicopter hovers low to shoot, where bullets reach it, and climbs out of reach to drop a line of bombs. */
function stepHeli(g: Game, e: Enemy, dt: number, rage: boolean) {
  const p = g.player;
  const phases = MISSIONS[g.mission].phases;
  const low = GROUND - 8 - e.h;
  e.anim += dt;
  e.vx = 0;
  if (e.state === "enter") {
    e.y = low;
    e.vx = -50;
    if (e.x <= e.home) {
      e.x = e.home;
      e.state = "idle";
      e.t = 1;
    }
  } else if (e.state === "idle") {
    e.y = low + Math.sin(g.time * 3) * 2;
    e.t -= dt;
    if (e.t <= 0 && !p.dead) {
      const next = phases[e.phase % phases.length];
      e.phase += 1;
      e.state = next;
      e.burst = next === "gun" ? (rage ? 5 : 3) : rage ? 3 : 2;
      e.aim = 0.55;
      e.t = 0;
    }
  } else if (e.state === "gun" || e.state === "rocket") {
    e.aim -= dt;
    if (e.aim <= 0) {
      const gun = e.state === "gun";
      const [vx, vy] = aimAt(g, e.x - 2, e.y + 20, gun ? 118 * g.diff : 185);
      if (gun) {
        fire(g, e.x - 4, e.y + 18, Math.min(vx, -40), vy, "orb", false);
        g.events.push("eshoot");
      } else {
        fire(g, e.x - 6, e.y + 19, Math.min(vx, -60), Math.max(vy, 4), "shell", false);
        g.shake = Math.max(g.shake, 2);
        g.events.push("cannon");
      }
      e.flash = -0.1;
      e.burst -= 1;
      if (e.burst > 0) e.aim = gun ? 0.16 : 0.5;
      else {
        e.state = "idle";
        e.t = (rage ? 0.7 : 1.2) / g.diff;
      }
    }
  } else if (e.state === "bombs") {
    e.y -= 80 * dt;
    if (e.y <= 44) {
      e.y = 44;
      e.state = "pass";
      e.t = 0.2;
    }
  } else if (e.state === "pass") {
    e.vx = rage ? -105 : -85;
    e.t -= dt;
    if (e.t <= 0) {
      e.t = rage ? 0.4 : 0.55;
      fire(g, e.x + e.w / 2 - 3, e.y + e.h, 0, 30, "mortar", false, 300, e.x + e.w / 2);
      g.events.push("throw");
    }
    if (e.x <= g.cam + 8) e.state = "back";
  } else if (e.state === "back") {
    e.vx = 120;
    if (e.x >= e.home) {
      e.x = e.home;
      e.state = "sink";
    }
  } else if (e.state === "sink") {
    e.y += 80 * dt;
    if (e.y >= low) {
      e.y = low;
      e.state = "idle";
      e.t = (rage ? 0.5 : 0.9) / g.diff;
    }
  }
  e.x += e.vx * dt;
  if (overlap(e, p)) hurt(g, 2, e.x + e.w / 2);
}

function stepBoss(g: Game, e: Enemy, dt: number) {
  const p = g.player;
  const m = MISSIONS[g.mission];
  const rage = e.hp < e.maxHp / 2;
  if (e.state === "dying" || e.state === "sleep") return;
  const wave = e.adds === 0 && rage ? 0 : e.adds === 1 && e.hp < e.maxHp / 4 ? 1 : -1;
  if (wave >= 0) {
    e.adds = wave + 1;
    m.adds[wave].forEach((type, k) => g.enemies.push(makeEnemy(type, g.cam - 16 - k * 17, GROUND, false, 9)));
  }
  if (m.boss === "heli") return stepHeli(g, e, dt, rage);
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
      const next = m.phases[e.phase % m.phases.length];
      e.phase += 1;
      e.state = next;
      e.burst = next === "cannon" ? (rage ? 3 : 2) + (m.boss === "mech" ? 1 : 0) : 1;
      e.aim = next === "charge" ? 0.7 : 0.55;
    }
  } else if (e.state === "cannon" || e.state === "mortar") {
    e.aim -= dt;
    if (e.aim <= 0) {
      if (e.state === "cannon") {
        const [vx, vy] = aimAt(g, e.x - 2, e.y + 19, 175 + (g.diff - 1) * 60);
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
        e.t = (rage ? 0.6 : 1.1) / g.diff;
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
      e.t = (rage ? 0.5 : 0.9) / g.diff;
    }
  }
  if (e.vx !== 0) e.anim += dt;
  e.x += e.vx * dt;
  e.y = GROUND - e.h;
  if (overlap(e, p)) hurt(g, 2, e.x + e.w / 2);
}

const SHOT_BOX: Record<Shot["kind"], [number, number]> = { bullet: [6, 2], orb: [5, 5], shell: [8, 5], mortar: [6, 6], bomb: [6, 6], grenade: [6, 6] };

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
      else if (s.kind === "bomb") blast(g, cx, cy, 16, 0, 1, false);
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
      if (!machine(e)) {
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
    else if (e.type === "drone") stepDrone(g, e, dt);
    else stepSoldier(g, e, dt);
  }
  g.enemies = g.enemies.filter((e) => !(e.dead && e.deadT > (machine(e) ? 0.1 : 1.3)) && !(e.zone < 0 && e.x < g.cam - 70));

  const boss = g.boss;
  boss.flash = boss.flash > 0 ? Math.max(0, boss.flash - dt) : Math.min(0, boss.flash + dt);
  if (boss.awake && live) stepBoss(g, boss, dt);
  if (g.status === "bossDying") {
    const before = g.endT;
    g.endT += dt;
    if (!boss.dead) {
      if (boss.h < 40) boss.y = Math.min(GROUND - boss.h, boss.y + 34 * dt);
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

  for (const k of g.picks) {
    k.t += dt;
    const box = { x: k.x, y: k.y + 90 * dt, w: 10, h: 10 };
    if (box.y + box.h <= GROUND && !g.solids.some((s) => !s.dead && overlap(box, s))) k.y = box.y;
    if (p.dead || !overlap({ x: k.x - 2, y: k.y - 2, w: 14, h: 14 }, p)) continue;
    k.dead = true;
    if (k.kind === "med") p.hp = Math.min(MAX_HP, p.hp + 2);
    else p.grenades = Math.min(MAX_GRENADES, p.grenades + 3);
    g.score += 50;
    g.events.push("pick");
  }
  g.picks = g.picks.filter((k) => !k.dead && k.t < 14 && k.x > g.cam - 40);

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
