import AsyncStorage from "@react-native-async-storage/async-storage";
import { PixelifySans_500Medium, PixelifySans_700Bold, useFonts } from "@expo-google-fonts/pixelify-sans";
import { Canvas, Picture, Skia, type SkPicture } from "@shopify/react-native-skia";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Platform, Pressable, Text, View, type GestureResponderEvent, type LayoutChangeEvent, type ViewInstance } from "react-native";
import { useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { drawFrame } from "@/components/game/render";
import { createGame, resize, step, type Game, type Input } from "@/lib/game/engine";
import { subscribeKeys } from "@/lib/game/keyboard";
import { computeLayout, pressed, type Layout, type Point, type Pressed } from "@/lib/game/layout";
import { subscribePointers } from "@/lib/game/pointer";
import { initSfx, playSfx } from "@/lib/game/sfx";
import { impact, success } from "@/lib/haptics";
import { useReduceMotion } from "@/lib/motion";

type Mode = "title" | "play" | "paused" | "over" | "victory";

const STEP = 1 / 60;
const BEST_KEY = "operacao.recorde";
const BOLD = "PixelifySans_700Bold";
const MEDIUM = "PixelifySans_500Medium";
const NONE: Pressed = { left: false, right: false, jump: false, fire: false, grenade: false, pause: false };

function emptyPicture(): SkPicture {
  const recorder = Skia.PictureRecorder();
  recorder.beginRecording(Skia.XYWHRect(0, 0, 1, 1));
  return recorder.finishRecordingAsPicture();
}

function MenuButton({ label, onPress, quiet = false }: { label: string; onPress: () => void; quiet?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className={
        quiet
          ? "min-h-[48px] min-w-[220px] items-center justify-center rounded-control border-2 border-foreground/40 px-6 active:opacity-70"
          : "min-h-[52px] min-w-[220px] items-center justify-center rounded-control border-2 border-foreground bg-primary px-6 active:opacity-80"
      }
    >
      <Text className={quiet ? "text-[17px] text-foreground" : "text-[20px] text-primary-foreground"} style={{ fontFamily: BOLD }}>
        {label}
      </Text>
    </Pressable>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View className="items-center">
      <Text className="text-[13px] text-muted-foreground" style={{ fontFamily: MEDIUM }}>
        {label}
      </Text>
      <Text className="text-[22px] text-foreground" style={{ fontFamily: BOLD, fontVariant: ["tabular-nums"] }}>
        {value}
      </Text>
    </View>
  );
}

export function GameScreen() {
  useFonts({ PixelifySans_500Medium, PixelifySans_700Bold });
  const insets = useSafeAreaInsets();
  const calm = useReduceMotion();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [mode, setModeState] = useState<Mode>("title");
  const [best, setBest] = useState(0);
  const [result, setResult] = useState({ score: 0, kills: 0, lives: 0, record: false });
  const [status, setStatus] = useState("");
  const picture = useSharedValue<SkPicture>(emptyPicture());

  const root = useRef<ViewInstance>(null);
  const offset = useRef({ x: 0, y: 0 });
  const modeRef = useRef<Mode>("title");
  const layoutRef = useRef<Layout | null>(null);
  const gameRef = useRef<Game | null>(null);
  const points = useRef<Point[]>([]);
  // Touches seen since the last frame, so a tap shorter than a frame still presses its button.
  const seen = useRef<Point[]>([]);
  const keys = useRef<Record<string, boolean>>({});
  // A key tapped and let go between two frames still counts once.
  const taps = useRef<Record<string, boolean>>({});
  const bestRef = useRef(0);
  const calmRef = useRef(calm);
  calmRef.current = calm;

  const setMode = useCallback((next: Mode) => {
    modeRef.current = next;
    setModeState(next);
  }, []);

  const start = useCallback(() => {
    const L = layoutRef.current;
    if (!L) return;
    initSfx();
    gameRef.current = createGame(L.viewW);
    points.current = [];
    seen.current = [];
    setMode("play");
  }, [setMode]);

  const actions = useRef({ start, setMode });
  actions.current = { start, setMode };

  useEffect(() => {
    AsyncStorage.getItem(BEST_KEY)
      .then((raw) => {
        const value = Number(raw) || 0;
        bestRef.current = value;
        setBest(value);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!size.w || !size.h) return;
    const L = computeLayout(size.w, size.h, insets);
    layoutRef.current = L;
    if (gameRef.current) resize(gameRef.current, L.viewW);
    else gameRef.current = createGame(L.viewW);
  }, [size, insets]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active" && modeRef.current === "play") actions.current.setMode("paused");
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    const unKeys = subscribeKeys((code, down) => {
      keys.current[code] = down;
      if (!down) return;
      taps.current[code] = true;
      const m = modeRef.current;
      if (code === "KeyP" || code === "Escape") {
        if (m === "play") actions.current.setMode("paused");
        else if (m === "paused") actions.current.setMode("play");
      } else if (code === "Enter" && m !== "play") {
        if (m === "paused") actions.current.setMode("play");
        else actions.current.start();
      }
    });
    const unPointers = subscribePointers((list) => {
      points.current = list.map((p) => ({ x: p.x - offset.current.x, y: p.y - offset.current.y }));
      seen.current.push(...points.current);
    });
    return () => {
      unKeys();
      unPointers();
    };
  }, []);

  useEffect(() => {
    let raf = 0;
    let last = 0;
    let acc = 0;
    let wasPause = false;
    let lastStatus = "";
    const old: SkPicture[] = [];
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const L = layoutRef.current;
      const g = gameRef.current;
      if (!L || !g) return;
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      const m = modeRef.current;
      const held = m === "play" ? pressed(L, seen.current.length ? [...points.current, ...seen.current] : points.current) : NONE;
      seen.current = [];
      const k = { ...taps.current, ...Object.fromEntries(Object.entries(keys.current).filter(([, on]) => on)) };
      taps.current = {};
      if (m === "play") {
        if (held.pause && !wasPause) actions.current.setMode("paused");
        wasPause = held.pause;
        const input: Input = {
          left: held.left || !!k.ArrowLeft,
          right: held.right || !!k.ArrowRight,
          jump: held.jump || !!k.Space || !!k.ArrowUp,
          fire: held.fire || !!k.KeyZ,
          grenade: held.grenade || !!k.KeyX,
        };
        acc += dt;
        let steps = 0;
        while (acc >= STEP && steps++ < 5) {
          step(g, input, STEP);
          acc -= STEP;
        }
        if (acc > STEP) acc = 0;
        if (g.events.length) {
          const seen = new Set(g.events);
          g.events.length = 0;
          for (const e of seen) playSfx(e);
          if (seen.has("hurt") || seen.has("bigboom")) impact();
          if (seen.has("victory")) success();
        }
        if (g.status === "gameover" || g.status === "victory") {
          const record = g.score > bestRef.current;
          if (record) {
            bestRef.current = g.score;
            setBest(g.score);
            AsyncStorage.setItem(BEST_KEY, String(g.score)).catch(() => {});
          }
          setResult({ score: g.score, kills: g.kills, lives: g.player.lives, record });
          actions.current.setMode(g.status === "victory" ? "victory" : "over");
        }
        const line = `Vidas ${Math.max(0, g.player.lives)}, saúde ${g.player.hp} de 5, granadas ${g.player.grenades}, inimigos derrotados ${g.kills}, pontos ${g.score}${g.boss.awake && !g.boss.dead ? `, chefe ${Math.ceil((g.boss.hp / g.boss.maxHp) * 100)}%` : ""}`;
        if (line !== lastStatus) {
          lastStatus = line;
          setStatus(line);
        }
      } else if (m !== "paused") g.time += dt;

      const recorder = Skia.PictureRecorder();
      const canvas = recorder.beginRecording(Skia.XYWHRect(0, 0, L.W, L.H));
      drawFrame(canvas, g, L, held, m === "play" || m === "paused", calmRef.current);
      const next = recorder.finishRecordingAsPicture();
      picture.value = next;
      if (Platform.OS === "web") {
        // The browser build frees drawings by hand; the phone's memory manager does it there.
        old.push(next);
        if (old.length > 3) old.shift()?.dispose();
        recorder.dispose();
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [picture]);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize({ w: width, h: height });
    root.current?.measureInWindow((x, y) => {
      offset.current = { x: x || 0, y: y || 0 };
    });
  };
  const onTouch = (e: GestureResponderEvent) => {
    points.current = e.nativeEvent.touches.map((t) => ({ x: t.pageX - offset.current.x, y: t.pageY - offset.current.y }));
    seen.current.push(...points.current);
  };
  const touch = Platform.OS === "web" ? {} : { onTouchStart: onTouch, onTouchMove: onTouch, onTouchEnd: onTouch, onTouchCancel: onTouch };

  const wide = size.w > size.h;
  const title = Math.max(22, Math.min(wide ? 46 : 40, size.w / 9.2));
  const points6 = (n: number) => String(n).padStart(6, "0");

  return (
    <View ref={root} className="flex-1 bg-background" onLayout={onLayout} {...touch}>
      <StatusBar hidden />
      <View
        className="absolute inset-0"
        pointerEvents="none"
        accessible
        accessibilityRole="image"
        accessibilityLabel={mode === "play" ? `Missão em andamento. ${status}` : "Selva da missão 01"}
        testID="cena"
      >
        <Canvas style={{ flex: 1 }}>
          <Picture picture={picture} />
        </Canvas>
      </View>

      {mode !== "play" ? (
        <View className="absolute inset-0 items-center justify-center bg-background/70 px-margin" style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
          {mode === "title" ? (
            <View className="items-center">
              <Text className="text-primary" style={{ fontFamily: BOLD, fontSize: title, lineHeight: title * 1.15, letterSpacing: 1 }}>
                OPERAÇÃO
              </Text>
              <Text className="text-foreground" style={{ fontFamily: BOLD, fontSize: title, lineHeight: title * 1.15, letterSpacing: 1 }}>
                SOBREVIVÊNCIA
              </Text>
              <Text className="mt-item text-[15px] text-muted-foreground" style={{ fontFamily: MEDIUM, letterSpacing: 1 }}>
                MISSÃO 01 · INVASÃO NA SELVA
              </Text>
              <View className="mt-group">
                <MenuButton label="INICIAR MISSÃO" onPress={start} />
              </View>
              <Text className="mt-inset text-[15px] text-foreground" style={{ fontFamily: MEDIUM, fontVariant: ["tabular-nums"] }}>
                {best > 0 ? `RECORDE ${points6(best)}` : "3 VIDAS · 10 GRANADAS"}
              </Text>
              {Platform.OS === "web" ? (
                <Text className="mt-stack text-center text-[13px] text-muted-foreground" style={{ fontFamily: MEDIUM }}>
                  No computador: setas movem · Espaço pula · Z atira · X granada
                </Text>
              ) : null}
            </View>
          ) : null}

          {mode === "paused" ? (
            <View className="items-center gap-item">
              <Text className="mb-inset text-foreground" style={{ fontFamily: BOLD, fontSize: 40, lineHeight: 46 }}>
                PAUSA
              </Text>
              <MenuButton label="CONTINUAR" onPress={() => setMode("play")} />
              <MenuButton label="REINICIAR MISSÃO" onPress={start} quiet />
            </View>
          ) : null}

          {mode === "over" || mode === "victory" ? (
            <View className="items-center">
              <Text
                className={mode === "victory" ? "text-primary" : "text-destructive"}
                style={{ fontFamily: BOLD, fontSize: Math.min(40, size.w / 9.5), lineHeight: 46 }}
              >
                {mode === "victory" ? "MISSÃO CUMPRIDA" : "GAME OVER"}
              </Text>
              <Text className="mt-inline text-[15px] text-muted-foreground" style={{ fontFamily: MEDIUM }}>
                {mode === "victory" ? "O chefe caiu e a selva é sua." : "O soldado caiu em território inimigo."}
              </Text>
              <View className="mt-inset flex-row gap-group">
                <Stat label="PONTOS" value={points6(result.score)} />
                <Stat label="DERROTADOS" value={String(result.kills)} />
                {mode === "victory" ? <Stat label="VIDAS" value={String(result.lives)} /> : null}
              </View>
              {result.record ? (
                <Text className="mt-stack text-[15px] text-primary" style={{ fontFamily: BOLD }}>
                  NOVO RECORDE
                </Text>
              ) : null}
              <View className="mt-inset">
                <MenuButton label={mode === "victory" ? "JOGAR DE NOVO" : "REINICIAR MISSÃO"} onPress={start} />
              </View>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
