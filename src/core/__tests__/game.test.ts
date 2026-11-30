import { describe, it, expect } from 'vitest'
import { createGame, rotatePiece, rotatePieceLive, dragBaseline, commitDrag, placeMirror, removeMirror, undo, redo, stepBack, stepForward, reset, isWon, getHint, currentPieces, canUndo, canRedo, canStepBack, canStepForward, isReplaying } from '../game'
import { HANDCRAFTED_LEVELS } from '../levels'
import { traceBeam } from '../raytrace'

const level = HANDCRAFTED_LEVELS[0]

describe('game transitions', () => {
  it('creates initial state with one snapshot', () => {
    const s = createGame(level)
    expect(s.snapshots).toHaveLength(1)
    expect(s.replayIndex).toBe(0)
    expect(currentPieces(s)).toHaveLength(level.emitters.length + level.prisms.length + level.mirrors.length + level.targets.length)
  })

  it('rotate pushes a snapshot and undo restores', () => {
    let s = createGame(level)
    s = rotatePiece(s, 'm1', 90)
    expect(s.snapshots).toHaveLength(2)
    expect((currentPieces(s).find((p) => p.id === 'm1') as { rotation?: number } | undefined)?.rotation).toBe(90)
    s = undo(s)
    expect((currentPieces(s).find((p) => p.id === 'm1') as { rotation?: number } | undefined)?.rotation).toBe(45)
    s = redo(s)
    expect((currentPieces(s).find((p) => p.id === 'm1') as { rotation?: number } | undefined)?.rotation).toBe(90)
  })

  it('new move truncates redo future', () => {
    let s = createGame(level)
    s = rotatePiece(s, 'm1', 90)
    s = rotatePiece(s, 'm1', 135)
    s = undo(s)
    s = rotatePiece(s, 'm1', 60)
    expect(canRedo(s)).toBe(false)
    expect((currentPieces(s).find((p) => p.id === 'm1') as { rotation?: number } | undefined)?.rotation).toBe(60)
  })

  it('place and remove mirror', () => {
    let s = createGame(level)
    s = placeMirror(s, { x: 100, y: 100 }, 'new-m')
    expect(currentPieces(s).some((p) => p.id === 'new-m')).toBe(true)
    s = removeMirror(s, 'new-m')
    expect(currentPieces(s).some((p) => p.id === 'new-m')).toBe(false)
  })

  it('reset restores initial layout', () => {
    let s = createGame(level)
    s = rotatePiece(s, 'm1', 90)
    s = rotatePiece(s, 'm1', 135)
    s = reset(s)
    expect(s.snapshots).toHaveLength(1)
    expect((currentPieces(s).find((p) => p.id === 'm1') as { rotation?: number } | undefined)?.rotation).toBe(45)
    expect(canUndo(s)).toBe(false)
  })

  it('isWon reflects beam hits', () => {
    const s = createGame(level)
    // initial level may or may not be won; just check consistency with traceBeam
    const { hitTargets } = traceBeam(level, currentPieces(s))
    const required = level.targets.filter((t) => t.required !== false)
    expect(isWon(s)).toBe(required.every((t) => hitTargets.includes(t.id)))
  })

  it('getHint returns null when won or a hint otherwise', () => {
    let s = createGame(level)
    const hint = getHint(s)
    const { hitTargets } = traceBeam(level, currentPieces(s))
    const required = level.targets.filter((t) => t.required !== false)
    const won = required.every((t) => hitTargets.includes(t.id))
    if (won) expect(hint).toBeNull()
    else expect(hint).not.toBeNull()
  })

  it('stepBack/stepForward move a replay cursor without touching the edit cursor', () => {
    let s = createGame(level)
    s = rotatePiece(s, 'm1', 90)
    s = rotatePiece(s, 'm1', 135)
    expect(s.replayIndex).toBe(2)
    s = stepBack(s)
    expect(s.replayIndex).toBe(2)
    expect(s.replayCursor).toBe(1)
    expect((currentPieces(s).find((p) => p.id === 'm1') as { rotation?: number } | undefined)?.rotation).toBe(90)
    expect(isReplaying(s)).toBe(true)
    s = stepForward(s)
    expect(s.replayCursor).toBe(2)
    expect((currentPieces(s).find((p) => p.id === 'm1') as { rotation?: number } | undefined)?.rotation).toBe(135)
    // undo still operates on the edit cursor and clears the replay cursor
    s = stepBack(s)
    s = undo(s)
    expect(s.replayIndex).toBe(1)
    expect(s.replayCursor).toBeNull()
    expect((currentPieces(s).find((p) => p.id === 'm1') as { rotation?: number } | undefined)?.rotation).toBe(90)
  })

  it('step cursor clamps at history bounds', () => {
    let s = createGame(level)
    s = rotatePiece(s, 'm1', 90)
    expect(canStepBack(s)).toBe(true)
    s = stepBack(s)
    expect(canStepBack(s)).toBe(false)
    expect(canStepForward(s)).toBe(true)
    s = stepForward(s)
    expect(canStepForward(s)).toBe(false)
  })
})

describe('drag coalescing', () => {
  it('rotatePiece is a no-op for identical rotation', () => {
    const level = { id: 't', name: 't', width: 100, height: 100, emitters: [], prisms: [], mirrors: [{ id: 'm1', kind: 'mirror', pos: { x: 50, y: 50 }, rotation: 45, length: 80 }], targets: [] } as any
    let s = createGame(level)
    const before = s.snapshots.length
    s = rotatePiece(s, 'm1', 45)
    expect(s.snapshots.length).toBe(before)
    expect(s.moves).toBe(0)
  })
  it('live rotate does not push snapshots; commit pushes one', () => {
    const level = { id: 't', name: 't', width: 100, height: 100, emitters: [], prisms: [], mirrors: [{ id: 'm1', kind: 'mirror', pos: { x: 50, y: 50 }, rotation: 0, length: 80 }], targets: [] } as any
    let s = createGame(level)
    const baseline = dragBaseline(s)
    s = rotatePieceLive(s, 'm1', 30)
    s = rotatePieceLive(s, 'm1', 60)
    s = rotatePieceLive(s, 'm1', 90)
    expect(s.snapshots.length).toBe(1)
    s = commitDrag(s, baseline)
    expect(s.snapshots.length).toBe(2)
    expect(s.moves).toBe(1)
    const m1 = currentPieces(s).find((p) => p.id === 'm1'); expect(m1 && (m1.kind === 'mirror' || m1.kind === 'prism') && m1.rotation).toBe(90)
  })
  it('commitDrag is a no-op when layout unchanged', () => {
    const level = { id: 't', name: 't', width: 100, height: 100, emitters: [], prisms: [], mirrors: [{ id: 'm1', kind: 'mirror', pos: { x: 50, y: 50 }, rotation: 0, length: 80 }], targets: [] } as any
    let s = createGame(level)
    const baseline = dragBaseline(s)
    s = rotatePieceLive(s, 'm1', 0)
    s = commitDrag(s, baseline)
    expect(s.snapshots.length).toBe(1)
  })
})

describe('getHint blocker naming', () => {
  it('names the actual blocking piece, not just the target', () => {
    const level = {
      id: 't', name: 't', width: 200, height: 200,
      emitters: [{ id: 'e1', kind: 'emitter', pos: { x: 10, y: 100 }, dir: { x: 1, y: 0 } }],
      prisms: [],
      mirrors: [{ id: 'm1', kind: 'mirror', pos: { x: 100, y: 100 }, rotation: 90, length: 40 }],
      targets: [{ id: 't1', kind: 'target', pos: { x: 190, y: 100 }, radius: 8 }],
    } as any
    const s = createGame(level)
    const hint = getHint(s)
    expect(hint).not.toBeNull()
    expect(hint!.pieceId).toBe('m1')
    expect(hint!.message).toContain('m1')
  })

  it('names edge exit when beam leaves the board', () => {
    const level = {
      id: 't', name: 't', width: 200, height: 200,
      emitters: [{ id: 'e1', kind: 'emitter', pos: { x: 10, y: 100 }, dir: { x: 1, y: 0 } }],
      prisms: [], mirrors: [],
      targets: [{ id: 't1', kind: 'target', pos: { x: 100, y: 20 }, radius: 8 }],
    } as any
    const s = createGame(level)
    const hint = getHint(s)
    expect(hint).not.toBeNull()
    expect(hint!.message).toMatch(/exits the board|misses/)
  })
})
