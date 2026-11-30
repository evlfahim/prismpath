# PrismPath

> A browser optics puzzle where light is the core mechanic: rotate/place prisms and mirrors so a beam refracts, reflects, and reaches every target before the path dies.

Task: PrismPath: browser optics puzzle where you bend light through prisms to reach targets; better than generic puzzles by making light the mechanic. #game #web _(idea from Jarvis)_

## Why it is better than what exists
- Generic match/tile puzzles: PrismPath makes the solution a physical light path, not a symbol swap
- Static maze games: beams show why a move works or fails in real time
- One-off puzzle demos: a deterministic core engine can be reused as a plugin
- Hard-coded levels: a seeded level generator plus handcrafted levels gives replayability

## Features
- Real-time ray tracing with refraction, reflection, absorption, and target detection
- Draggable/rotatable prisms, mirrors, and beam emitters with undo and reset
- Handcrafted levels plus seeded procedural levels with difficulty ratings
- Scoring for path length, moves, and efficiency with best-score persistence
- Hint system that highlights the next blocking element and shows the expected beam direction
- Replay/step-through mode and shareable level codes
- Keyboard, touch, and reduced-motion accessibility support
- Deterministic core logic separate from rendering for testing and plugin reuse

## Stack
TypeScript + Vite + Canvas 2D + Vitest; plain web app, no paid services, no backend required

## Becoming a plugin
Core engine in src/core as a dependency-free ESM module exposing createGame/step/render-state APIs; web UI is one adapter, so it can be wrapped as a browser extension, VS Code/Obsidian-style plugin, or embedded widget without changing physics

## Steps
- [x] 1. Scaffold Vite + TypeScript + Vitest app and add npm scripts for dev, test, build
- [x] 2. Define core types: emitter, prism, mirror, target, level, beam segment, and game state
- [x] 3. Implement pure ray tracer: direction, reflection, refraction, absorption, target hit, and max-bounce guard
- [x] 4. Add level schema and 3 handcrafted levels plus a seeded generator with difficulty metadata
- [x] 5. Build Canvas renderer for board, prisms, targets, and glowing beam path
- [x] 6. Add pointer/touch/keyboard controls for rotating prisms and placing/removing mirrors
- [x] 7. Implement undo, reset, hint, and replay/step-through state transitions
- [x] 8. Add scoring, best-score persistence, and shareable level-code encode/decode
- [x] 9. Write unit tests for ray tracing, level validation, generator determinism, and scoring
- [x] 10. Add accessibility pass: focus states, reduced motion, high-contrast beam, keyboard-only play
- [x] 11. Add local build/preview and a simple static deploy check
- [x] 12. Write README with run instructions, controls, architecture, and plugin-wrapping guide
- [x] 13. Add a level picker (handcrafted + seeded generator with difficulty ratings) and make the default level unwon on load
- [ ] 14. Coalesce drag-rotate snapshots (debounce/coalesce per drag gesture) and skip snapshots for no-op rotations
- [ ] 15. Improve getHint to name the actual blocking piece/segment, not just the target id
- [ ] 16. Add a paste/load path for level codes and make Step/replay distinct from Undo/Redo
