# Changelog

All notable changes to this project are documented here.

## [0.1.0] - 2026-11-30

Initial release.

### Features
- Real-time ray tracing: refraction, reflection, absorption, target detection, max-bounce guard
- Draggable/rotatable prisms and mirrors, placeable mirrors, beam emitters
- Handcrafted levels plus seeded procedural levels with difficulty ratings (easy / medium / hard / expert)
- Undo / Redo, Reset, Hint (names the blocking piece + expected beam direction)
- Replay / step-through mode, separate from Undo/Redo
- Scoring for path length, moves, and efficiency, with best-score persistence
- Shareable level codes (`PP1.…`) — copy and paste to load custom levels
- Keyboard, touch, and reduced-motion accessibility support
- Deterministic, dependency-free core engine separate from rendering
