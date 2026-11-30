/**
 * Game state transitions for PrismPath.
 * Pure, deterministic: no DOM, no rendering.
 *
 * Snapshot model: snapshots[0] is the initial piece layout; snapshots[k] is the
 * layout after k moves. replayIndex is the cursor (0 = initial state).
 * Undo/redo/step-through move the cursor; a new move truncates the future.
 */
import type { BeamSegment, Level, Mirror, Piece, Prism, Target, Vec } from './types'
import { traceBeam } from './raytrace'

export interface GameState {
  level: Level
  snapshots: Piece[][]
  replayIndex: number
  moves: number
  /**
   * Replay cursor: when set, the board shows snapshots[replayCursor] without
   * changing the edit cursor (replayIndex). Undo/redo clear it.
   */
  replayCursor: number | null
}

export interface Hint {
  /** id of the piece to highlight (undefined if no piece is the blocker) */
  pieceId?: string
  /** expected beam direction at the blocker (unit vector) */
  direction?: Vec
  message: string
}

function clonePieces(pieces: Piece[]): Piece[] {
  return pieces.map((p) => ({ ...p, pos: { ...p.pos }, ...(p.kind === 'emitter' ? { dir: { ...p.dir } } : {}) }))
}

export function createGame(level: Level): GameState {
  const initial = clonePieces([...level.emitters, ...level.prisms, ...level.mirrors, ...level.targets])
  return { level, snapshots: [initial], replayIndex: 0, moves: 0, replayCursor: null }
}

export function currentPieces(state: GameState): Piece[] {
  return state.snapshots[state.replayCursor ?? state.replayIndex]
}

export function isWon(state: GameState): boolean {
  const { hitTargets } = traceBeam(state.level, currentPieces(state))
  const required = state.level.targets.filter((t) => t.required !== false)
  return required.every((t) => hitTargets.includes(t.id))
}

/** Apply a mutation to the current layout and push a snapshot. */
export function applyMove(state: GameState, mutate: (pieces: Piece[]) => void): GameState {
  const current = state.snapshots[state.replayIndex]
  const next = clonePieces(current)
  mutate(next)
  const snapshots = state.snapshots.slice(0, state.replayIndex + 1)
  snapshots.push(next)
  return { level: state.level, snapshots, replayIndex: snapshots.length - 1, moves: snapshots.length - 1, replayCursor: null }
}

function normalizeRotation(rotation: number): number {
  return ((rotation % 360) + 360) % 360
}

export function rotatePiece(state: GameState, id: string, rotation: number): GameState {
  const current = state.snapshots[state.replayIndex]
  const piece = current.find((x) => x.id === id)
  if (!piece || (piece.kind !== 'prism' && piece.kind !== 'mirror')) return state
  const norm = normalizeRotation(rotation)
  if (piece.rotation === norm) return state
  return applyMove(state, (pieces) => {
    const p = pieces.find((x) => x.id === id)
    if (p && (p.kind === 'prism' || p.kind === 'mirror')) p.rotation = norm
  })
}

/**
 * Live rotation during a drag gesture: updates the current snapshot in place
 * without pushing a new snapshot. Call commitDrag() at gesture end to push one.
 */
export function rotatePieceLive(state: GameState, id: string, rotation: number): GameState {
  const current = state.snapshots[state.replayIndex]
  const piece = current.find((x) => x.id === id)
  if (!piece || (piece.kind !== 'prism' && piece.kind !== 'mirror')) return state
  const norm = normalizeRotation(rotation)
  if (piece.rotation === norm) return state
  const next = clonePieces(current)
  const p = next.find((x) => x.id === id)
  if (!p || (p.kind !== 'prism' && p.kind !== 'mirror')) return state
  p.rotation = norm
  const snapshots = state.snapshots.slice(0, state.replayIndex + 1)
  snapshots[state.replayIndex] = next
  return { ...state, snapshots, replayCursor: null }
}

/** Snapshot of the layout at drag start (baseline for commitDrag). */
export function dragBaseline(state: GameState): Piece[] {
  return clonePieces(state.snapshots[state.replayIndex])
}

/** Push a snapshot for a drag gesture if the layout differs from the baseline. */
export function commitDrag(state: GameState, baseline: Piece[]): GameState {
  const current = state.snapshots[state.replayIndex]
  if (JSON.stringify(current) === JSON.stringify(baseline)) return state
  const snapshots = state.snapshots.slice(0, state.replayIndex)
  snapshots.push(clonePieces(baseline))
  snapshots.push(clonePieces(current))
  return { level: state.level, snapshots, replayIndex: snapshots.length - 1, moves: snapshots.length - 1, replayCursor: null }
}

export function placeMirror(state: GameState, pos: Vec, id: string, length = 80): GameState {
  return applyMove(state, (pieces) => {
    const mirror: Mirror = {
      id,
      kind: 'mirror',
      pos: {
        x: Math.max(0, Math.min(state.level.width, pos.x)),
        y: Math.max(0, Math.min(state.level.height, pos.y)),
      },
      rotation: 0,
      length,
    }
    pieces.push(mirror)
  })
}

export function removeMirror(state: GameState, id: string): GameState {
  return applyMove(state, (pieces) => {
    const idx = pieces.findIndex((p) => p.id === id && p.kind === 'mirror')
    if (idx !== -1) pieces.splice(idx, 1)
  })
}

export function undo(state: GameState): GameState {
  if (state.replayIndex <= 0) return state
  const replayIndex = state.replayIndex - 1
  return { ...state, replayIndex, moves: replayIndex, replayCursor: null }
}

export function redo(state: GameState): GameState {
  if (state.replayIndex >= state.snapshots.length - 1) return state
  const replayIndex = state.replayIndex + 1
  return { ...state, replayIndex, moves: replayIndex, replayCursor: null }
}

/**
 * Replay/step-through: move a separate cursor over history without touching
 * the edit cursor. Undo/redo still operate on replayIndex and clear the replay
 * cursor.
 */
export function stepBack(state: GameState): GameState {
  const cursor = state.replayCursor ?? state.replayIndex
  if (cursor <= 0) return state
  return { ...state, replayCursor: cursor - 1 }
}

export function stepForward(state: GameState): GameState {
  const cursor = state.replayCursor ?? state.replayIndex
  if (cursor >= state.snapshots.length - 1) return state
  return { ...state, replayCursor: cursor + 1 }
}

export function reset(state: GameState): GameState {
  return { level: state.level, snapshots: [clonePieces(state.snapshots[0])], replayIndex: 0, moves: 0, replayCursor: null }
}

export function canUndo(state: GameState): boolean {
  return state.replayIndex > 0
}

export function canRedo(state: GameState): boolean {
  return state.replayIndex < state.snapshots.length - 1
}

export function canStepBack(state: GameState): boolean {
  return (state.replayCursor ?? state.replayIndex) > 0
}

export function canStepForward(state: GameState): boolean {
  return (state.replayCursor ?? state.replayIndex) < state.snapshots.length - 1
}

export function isReplaying(state: GameState): boolean {
  return state.replayCursor !== null
}

// ---------- hints ----------

function nearestPiece(pieces: Piece[], p: Vec, maxDist: number): Piece | null {
  let best: Piece | null = null
  let bestD = maxDist
  for (const piece of pieces) {
    const d = Math.hypot(piece.pos.x - p.x, piece.pos.y - p.y)
    if (d < bestD) { bestD = d; best = piece }
  }
  return best
}

/**
 * Highlight the next blocking element and show the expected beam direction.
 * Returns null when the level is already won.
 */
export function getHint(state: GameState): Hint | null {
  const pieces = currentPieces(state)
  const { segments, hitTargets, lastHit, lastPieceId } = traceBeam(state.level, pieces)
  const required = state.level.targets.filter((t) => t.required !== false)
  const missing = required.filter((t) => !hitTargets.includes(t.id))
  if (missing.length === 0) return null

  const target = missing[0]
  const last = segments[segments.length - 1]
  if (!last) {
    return { pieceId: target.id, message: `Beam never reaches ${target.id}. Check the emitter direction.` }
  }

  const dir = last.dir
  const dirDeg = Math.round((Math.atan2(dir.y, dir.x) * 180) / Math.PI)

  // Name the actual blocking piece: the last piece the beam interacted with
  // before termination, falling back to the nearest piece to the beam end.
  const blocker = (lastPieceId && pieces.find((p) => p.id === lastPieceId && p.kind !== 'target')) || nearestPiece(pieces, last.to, 80)
  if (blocker && blocker.kind !== 'target') {
    return {
      pieceId: blocker.id,
      direction: dir,
      message: `Beam stops at ${blocker.kind} ${blocker.id} (${dirDeg}°) — adjust it so the beam reaches ${target.id}.`,
    }
  }

  if (lastHit?.kind === 'edge') {
    return {
      pieceId: target.id,
      direction: dir,
      message: `Beam exits the board at ${dirDeg}° and never reaches ${target.id} — adjust the path toward the target.`,
    }
  }
  if (lastHit?.kind === 'maxBounces') {
    return {
      pieceId: target.id,
      direction: dir,
      message: `Beam loops too many times before reaching ${target.id} — adjust the mirrors/prisms to shorten the path.`,
    }
  }
  return {
    pieceId: target.id,
    direction: dir,
    message: `Beam misses ${target.id} (${dirDeg}°) — the path is blocked before the target.`,
  }
}

export type { BeamSegment, Target, Prism, Mirror }
