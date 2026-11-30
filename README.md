# PrismPath

A browser optics puzzle where light is the core mechanic: rotate prisms and mirrors so a beam refracts, reflects, and reaches every target before the path dies.

![PrismPath desktop](docs/screenshots/desktop.png)

![PrismPath mobile](docs/screenshots/mobile.png)

Built with TypeScript + Vite + Canvas 2D + Vitest. Plain web app, no backend, no paid services.

## Why PrismPath

| Alternative | Why PrismPath is better |
| --- | --- |
| Generic match/tile puzzles | The solution is a physical light path, not a symbol swap — you see *why* a move works |
| Static maze games | The beam shows in real time why a move works or fails |
| One-off puzzle demos | A deterministic, dependency-free core engine is reusable as a plugin |
| Hard-coded levels | Handcrafted levels plus a seeded generator with difficulty ratings give replayability |

## Features

- Real-time ray tracing: refraction, reflection, absorption, target detection, max-bounce guard
- Draggable/rotatable prisms and mirrors, placeable mirrors, beam emitters
- Undo / Redo, Reset, Hint (names the blocking piece + expected beam direction)
- Replay / step-through mode, separate from Undo/Redo
- Handcrafted levels plus seeded procedural levels (easy / medium / hard / expert)
- Scoring for path length, moves, and efficiency, with best-score persistence
- Shareable level codes (`PP1.…`) — copy and paste to load custom levels
- Keyboard, touch, and reduced-motion accessibility support
- Deterministic core logic separate from rendering for testing and plugin reuse

## Install and run

```bash
npm install
npm run dev        # local dev server (Vite)
```

Open the printed local URL in a browser.

## Tests

```bash
npm test           # Vitest suite (core + UI)
npm run build      # typecheck + production build into dist/
npm run preview    # serve the production build locally
npm run deploy:check  # build + validate dist/
```

## Controls

- **Drag** a prism or mirror to rotate it (pointer, touch, or mouse)
- **Click empty board** to place a mirror
- **Right-click / Delete** a mirror to remove it
- **Arrow keys** rotate the selected piece; **Enter/Space** rotates 45°; **Esc** deselects
- **Ctrl+Z** undo · **Ctrl+Shift+Z** / **Ctrl+Y** redo
- Toolbar: Undo / Redo / Reset / Hint / Step ◀ ▶ / Exit replay / High-contrast toggle
- **Copy code** copies a shareable level code; **Paste / Load** loads one from the input or clipboard

Keyboard-only play is supported: the canvas is focusable and all actions are reachable via Tab + Enter. Reduced-motion and high-contrast preferences are respected automatically (and can be toggled manually).

## Architecture

```
src/core/        dependency-free, deterministic engine (no DOM, no rendering)
  types.ts       emitter / prism / mirror / target / level / beam segment / game state
  raytrace.ts    pure ray tracer: direction, reflection, refraction, absorption,
                 target hit, max-bounce guard
  levels.ts      level schema + validateLevel, handcrafted levels, seeded generator
  game.ts        snapshot-based state: rotate/place/remove/undo/redo/step/reset,
                 replay cursor, isWon, getHint
  scoring.ts     computeScore (win bonus + efficiency + move/path-length bonuses)
  levelcode.ts   PP1. base64url level-code encode/decode with validation
src/ui/          browser adapter
  renderer.ts    Canvas 2D renderer: board, prisms, mirrors, targets, glowing beam
  controls.ts    pointer/touch/keyboard input → game actions
  storage.ts     localStorage best-score persistence (injectable storage)
src/main.ts      wires core + UI: toolbar, status line (aria-live), score/best readout,
                level-code copy + paste/load, replay controls, high-contrast toggle
scripts/check-dist.mjs   static deploy sanity check
```

The core is a pure ESM module (`src/core/index.ts`) with no DOM dependencies, so the same physics can be reused anywhere.

## Plugin wrapping

The engine is dependency-free and deterministic. To wrap it as a plugin:

1. Import the core: `import { createGame, rotatePiece, traceBeam, ... } from 'prismpath/core'`
   (or copy `src/core/` into your plugin — it has zero runtime dependencies).
2. Keep your own renderer/input layer. The web app's `src/ui/` is one adapter; a browser extension, VS Code/Obsidian-style plugin, or embedded widget can implement its own canvas/DOM rendering against the same `GameState`.
3. Drive the game with the snapshot API: `createGame(level)` → `rotatePiece` / `placeMirror` / `removeMirror` / `undo` / `redo` / `stepBack` / `stepForward` / `reset` → `isWon` / `computeScore` / `getHint`.
4. Persist best scores yourself (or reuse `src/ui/storage.ts`'s injectable `StorageLike` interface).
5. Share levels via `encodeLevelCode(level)` / `decodeLevelCode(code)`.

## Accessibility

- Focus states on canvas and toolbar buttons
- `prefers-reduced-motion` and `prefers-contrast: more` auto-detection plus a manual high-contrast toggle
- High-contrast beam rendering (thicker, brighter)
- Keyboard-only play with aria-live status announcements

## License

MIT (see repository).
