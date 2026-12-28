import { requireOptionalNativeModule } from "expo";
import type * as AudioModule from "expo-audio";
import { Platform } from "react-native";

import type { GameEvent } from "./engine";

// A build made before sound was added has no audio module: the game then plays silently instead of closing.
const Audio: typeof AudioModule | null =
  Platform.OS === "web" || requireOptionalNativeModule("ExpoAudio") ? require("expo-audio") : null;

const SOURCES: Partial<Record<GameEvent, [number, number, number]>> = {
  shoot: [require("../../assets/sfx/shoot.wav"), 4, 0.35],
  eshoot: [require("../../assets/sfx/eshoot.wav"), 3, 0.4],
  boom: [require("../../assets/sfx/boom.wav"), 3, 0.7],
  bigboom: [require("../../assets/sfx/bigboom.wav"), 3, 0.9],
  jump: [require("../../assets/sfx/jump.wav"), 2, 0.3],
  hurt: [require("../../assets/sfx/hurt.wav"), 2, 0.7],
  hit: [require("../../assets/sfx/hit.wav"), 3, 0.3],
  throw: [require("../../assets/sfx/throw.wav"), 2, 0.5],
  cannon: [require("../../assets/sfx/cannon.wav"), 2, 0.8],
  boss: [require("../../assets/sfx/cannon.wav"), 1, 0.8],
  victory: [require("../../assets/sfx/victory.wav"), 1, 0.7],
  gameover: [require("../../assets/sfx/gameover.wav"), 1, 0.7],
  go: [require("../../assets/sfx/go.wav"), 1, 0.6],
  pick: [require("../../assets/sfx/go.wav"), 2, 0.35],
};

type Pool = { players: AudioModule.AudioPlayer[]; next: number };
const pools: Partial<Record<GameEvent, Pool>> = {};
let ready = false;

/** Loads the sounds once, on the first tap, so the first shot is not late. */
export function initSfx() {
  if (ready || !Audio) return;
  ready = true;
  try {
    for (const [name, [source, voices, volume]] of Object.entries(SOURCES) as [GameEvent, [number, number, number]][]) {
      const players = Array.from({ length: voices }, () => {
        const player = Audio.createAudioPlayer(source);
        player.volume = volume;
        return player;
      });
      pools[name] = { players, next: 0 };
    }
  } catch {
    // No sound on this device; the game goes on.
  }
}

export function playSfx(name: GameEvent) {
  const pool = pools[name];
  if (!pool) return;
  const player = pool.players[pool.next++ % pool.players.length];
  try {
    player.seekTo(0).catch(() => {});
    player.play();
  } catch {
    // A sound that fails to start is skipped.
  }
}
