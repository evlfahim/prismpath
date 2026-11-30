import { describe, it, expect } from 'vitest'
import type { Level, BeamSegment } from '../types'
import type { GameState } from '../game'

describe('core types', () => {
  it('accepts a well-formed level', () => {
    const level: Level = {
      id: 'test', name: 'Test', difficulty: 'easy', width: 400, height: 300,
      emitters: [{ id: 'e1', kind: 'emitter', pos: { x: 10, y: 150 }, dir: { x: 1, y: 0 } }],
      prisms: [{ id: 'p1', kind: 'prism', pos: { x: 200, y: 150 }, rotation: 0, shape: 'triangle', index: 1.5, size: 40 }],
      mirrors: [{ id: 'm1', kind: 'mirror', pos: { x: 300, y: 150 }, rotation: 45, length: 60 }],
      targets: [{ id: 't1', kind: 'target', pos: { x: 380, y: 150 }, radius: 12 }],
    }
    expect(level.emitters).toHaveLength(1)
    expect(level.prisms[0].index).toBeGreaterThan(1)
  })

  it('accepts a game state shape', () => {
    const seg: BeamSegment = { from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, dir: { x: 1, y: 0 }, bounces: 0, endReason: 'none' }
    const state: GameState = { level: {} as Level, snapshots: [], replayIndex: 0, moves: 0, replayCursor: null }
    expect(state.snapshots).toHaveLength(0)
    expect(seg.endReason).toBe('none')
  })
})
