import { describe, expect, test } from "bun:test";

import { BOSS_HP, MAX_HP, MISSIONS, START_GRENADES, START_LIVES, createGame, damage, hurt, step, type Game, type Input } from "./engine";

const none: Input = { left: false, right: false, jump: false, fire: false, grenade: false };
const DT = 1 / 60;
const run = (g: Game, inp: Input, seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) step(g, inp, DT);
};
const started = () => {
  const g = createGame(320);
  run(g, none, 2);
  return g;
};

let turned = false;

/** A simple player: walks right shooting, turns on whoever is level with it, hops what blocks it. */
function bot(g: Game, frame: number): Input {
  const p = g.player;
  const foes = [...g.enemies, g.boss].filter(
    (e) => e.awake && !e.dead && e.x + e.w > g.cam && e.x < g.cam + g.viewW && (e.type === "drone" || Math.abs(e.y + e.h - (p.y + p.h)) < 14),
  );
  const behind = foes.some((e) => e.x + e.w / 2 < p.x + p.w / 2 - (turned ? -4 : 4));
  const left = behind && !foes.some((e) => e.x > p.x + p.w && e.x - p.x < 60);
  turned = left;
  const boss = g.boss.awake && !g.boss.dead;
  const hold = boss && g.boss.x - p.x < 150 && !left;
  return {
    left,
    right: !left && !hold,
    jump: (p.blocked && p.ground) || (!p.ground && p.vy < 0),
    fire: true,
    grenade: boss && frame % 40 < 20,
  };
}

describe("mission rules", () => {
  test("the soldier walks in and the mission starts with full health, lives and grenades", () => {
    const g = started();
    expect(g.status).toBe("play");
    expect(g.player.hp).toBe(MAX_HP);
    expect(g.player.lives).toBe(START_LIVES);
    expect(g.player.grenades).toBe(START_GRENADES);
  });

  test("moving, jumping and landing", () => {
    const g = started();
    const x = g.player.x;
    run(g, { ...none, right: true }, 1);
    expect(g.player.x).toBeGreaterThan(x + 50);
    step(g, { ...none, jump: true }, DT);
    run(g, { ...none, jump: true }, 0.2);
    expect(g.player.ground).toBe(false);
    run(g, none, 1);
    expect(g.player.ground).toBe(true);
  });

  test("shooting fires visible projectiles and a grenade uses one of the stock", () => {
    const g = started();
    run(g, { ...none, fire: true }, 0.5);
    expect(g.shots.filter((s) => s.kind === "bullet").length).toBeGreaterThan(1);
    step(g, { ...none, grenade: true }, DT);
    expect(g.player.grenades).toBe(START_GRENADES - 1);
    expect(g.shots.some((s) => s.kind === "grenade")).toBe(true);
  });

  test("enemy hits take health, losing all health costs a life, losing all lives ends the game", () => {
    const g = started();
    hurt(g, 1, 999);
    expect(g.player.hp).toBe(MAX_HP - 1);
    hurt(g, 1, 999);
    expect(g.player.hp).toBe(MAX_HP - 1); // briefly invulnerable after a hit
    for (let life = START_LIVES; life > 0; life--) {
      g.player.inv = 0;
      hurt(g, MAX_HP, 999);
      expect(g.player.lives).toBe(life - 1);
      run(g, none, 2);
      g.player.inv = 0;
    }
    expect(g.status).toBe("gameover");
  });

  test("defeating an enemy scores and counts it", () => {
    const g = started();
    const e = g.enemies[0];
    e.awake = true;
    damage(g, e, 99);
    expect(g.kills).toBe(1);
    expect(g.score).toBeGreaterThan(0);
  });

  test("defeating the boss wins the mission", () => {
    const g = started();
    g.boss.awake = true;
    g.boss.state = "idle";
    expect(g.boss.hp).toBe(BOSS_HP);
    damage(g, g.boss, BOSS_HP);
    run(g, none, 5);
    expect(g.status).toBe("victory");
  });

  test("there are 4 missions and each can be played from the first step to victory", () => {
    expect(MISSIONS.length).toBe(4);
    for (let mission = 0; mission < MISSIONS.length; mission++)
      for (const viewW of [240, 390]) {
        const g = createGame(viewW, mission);
        g.god = true;
        turned = false;
        let frame = 0;
        while (g.status !== "victory" && frame < 60 * 600) step(g, bot(g, frame++), DT);
        expect(`${mission} ${viewW} ${g.status}`).toBe(`${mission} ${viewW} victory`);
        expect(g.zones.every((z) => z.done)).toBe(true);
        expect(g.kills).toBeGreaterThan(20);
      }
  });

  test("the next mission keeps the score and the lives left plus one, with full health and grenades", () => {
    const g = createGame(320, 1, { score: 4200, lives: 2 });
    expect(g.score).toBe(4200);
    expect(g.player.lives).toBe(3);
    expect(g.player.hp).toBe(MAX_HP);
    expect(g.player.grenades).toBe(START_GRENADES);
    expect(createGame(320, 2, { score: 0, lives: 5 }).player.lives).toBe(5);
  });

  test("broken crates drop supplies: grenades, then a medkit", () => {
    const g = started();
    g.player.hp = 2;
    g.player.grenades = 4;
    const crates = g.solids.filter((s) => s.kind === "crate");
    for (const c of crates.slice(0, 3)) c.hp = 1;
    const collect = (i: number) => {
      const c = crates[i];
      g.player.x = c.x - 40;
      g.cam = c.x - 100;
      g.locked = true;
      g.enemies = [];
      run(g, { ...none, fire: true }, 0.5);
      g.shots = [];
      run(g, { ...none, right: true }, 1);
    };
    collect(0);
    expect(g.player.grenades).toBe(7);
    collect(1);
    collect(2);
    expect(g.player.hp).toBe(4);
  });

  test("later missions bring grenadiers, drones and a helicopter that bullets reach when it hovers low", () => {
    const types = (m: number) => new Set(createGame(320, m).enemies.map((e) => e.type));
    expect(types(0).has("grenadier")).toBe(false);
    expect(types(1).has("grenadier")).toBe(true);
    expect(types(2).has("drone")).toBe(true);
    const g = createGame(320, 2);
    run(g, none, 2);
    g.enemies = [];
    g.boss.awake = true;
    g.boss.state = "idle";
    g.boss.x = g.player.x + 60;
    const hp = g.boss.hp;
    run(g, { ...none, fire: true }, 0.5);
    expect(g.boss.hp).toBeLessThan(hp);
  });

  test("a careless player does not survive the mission", () => {
    const g = createGame(320);
    let frame = 0;
    while (g.status !== "victory" && g.status !== "gameover" && frame < 60 * 600) step(g, { ...none, right: true, jump: g.player.blocked }, DT), frame++;
    expect(g.status).toBe("gameover");
  });
});
