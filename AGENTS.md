
## Game structure
- The game lives in `expo/`: rules in `expo/lib/game/engine.ts` (pure logic, fixed 60 Hz step, tested with `bun test lib/game`), pixel art generated in code in `expo/lib/game/sprites.ts`, drawing in `expo/components/game/render.ts` (one Skia picture per frame). Why: rules stay testable without a device and no heavy game library is needed.
- Touch controls are drawn in the Skia scene and hit-tested in `expo/lib/game/layout.ts`; keyboard and mouse input live in `*.web.ts` twins. Why: multi-touch must work on phones, and phones have no DOM.
