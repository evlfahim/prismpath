# PrismPath

A browser optics puzzle: rotate prisms and mirrors so a beam of light refracts,
reflects, and reaches every target before the path dies. Light is the mechanic —
the solution is a physical light path, not a symbol swap.

Built with TypeScript + Vite + Canvas 2D + Vitest. Plain web app, no backend.

## Quick start

```bash
npm install
npm run dev        # local dev server (Vite)
npm test           # run the Vitest suite
npm run build      # typecheck + production build into dist/
npm run preview    # serve the production build locally
npm run deploy:check  # build + validate dist/ (index.html, asset refs, non-empty bundles)
```

## Controls

- **Drag** a prism or mirror to rotate it (pointer, touch, or mouse)
- **Click empty board** to place a mirror
- **Right-click / Delete** a mirror to remove it
- **Arrow keys** rotate the selected piece; **Enter/Space** rotates 45°; **Esc** deselects
- **Ctrl+Z** undo · **Ctrl+Shift+Z** / **Ctrl+Y** redo
- Toolbar: Undo / Redo / Reset / Hint / Step (replay step-through) / Exit replay / High-contrast toggle
- **Copy code** copies a shareable level code (`PP1.…`) to the clipboard
- **Paste / Load** a level code from the input (or clipboard) to load a custom level

Undo/Redo move the edit cursor and clear any replay view. Step ◀ / Step ▶ move a
separate replay cursor over history without changing the edit cursor; **Exit replay**
returns to the latest state.

Keyboard-only play is supported: the canvas is focusable and all actions are
reachable via Tab + Enter. Reduced-motion and high-contrast preferences are
respected automatically (and can be toggled manually).

## Architecture

```
src/core/        dependency-free, deterministic engine (no DOM, no rendering)
  types.ts       emitter / prism / mirror / target / level / beam segment / game state
  raytrace.ts    pure ray tracer: direction, reflection, refraction, absorption,
                 target hit, max-bounce guard
  levels.ts      level schema + validateLevel, 3 handcrafted levels, seeded generator
  game.ts        snapshot-based game state: rotate/place/remove/undo/redo/step/reset,
                 replay cursor (step-through), isWon, getHint (blocker highlight +
                 expected beam direction)
  scoring.ts     computeScore (win bonus + efficiency + move/path-length bonuses),
                 isBetterScore
  levelcode.ts   PP1. base64url level-code encode/decode with validation
src/ui/          browser adapter
  renderer.ts    Canvas 2D renderer: board, prisms, mirrors, targets, glowing beam
  controls.ts    pointer/touch/keyboard input → game actions
  storage.ts     localStorage best-score persistence (injectable storage)
src/main.ts      wires core + UI: toolbar, status line (aria-live), score/best readout,
                level-code copy + paste/load, replay controls, high-contrast toggle
scripts/check-dist.mjs   static deploy sanity check
```

The core is a pure ESM module (`src/core/index.ts`) with no DOM dependencies, so
the same physics can be reused anywhere.

## Plugin wrapping

The engine is dependency-free and deterministic. To wrap it as a plugin:

1. Import the core: `import { createGame, rotatePiece, traceBeam, ... } from 'prismpath/core'`
   (or copy `src/core/` into your plugin — it has zero runtime dependencies).
2. Keep your own renderer/input layer. The web app's `src/ui/` is one adapter;
   a browser extension, VS Code/Obsidian-style plugin, or embedded widget can
   implement its own canvas/DOM rendering against the same `GameState`.
3. Drive the game with the snapshot API: `createGame(level)` →
   `rotatePiece` / `placeMirror` / `removeMirror` / `undo` / `redo` / `stepBack` /
   `stepForward` / `reset` → `isWon` / `computeScore` / `getHint`.
4. Persist best scores yourself (or reuse `src/ui/storage.ts`'s injectable
   `StorageLike` interface).
5. Share levels via `encodeLevelCode(level)` / `decodeLevelCode(code)`.

## Testing

`npm test` runs the Vitest suite covering ray tracing (edge termination, 45°
reflection, refraction, multi-emitter, determinism), level validation, generator
determinism and difficulty scaling, scoring, level-code round-trips, storage,
and game-state transitions.

## Accessibility

- Focus states on canvas and toolbar buttons
- `prefers-reduced-motion` and `prefers-contrast: more` auto-detection plus a manual high-contrast toggle
- High-contrast beam rendering (thicker, brighter)
- Keyboard-only play with aria-live status announcements
