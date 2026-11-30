import { describe, it, expect } from 'vitest'
import { traceBeam, prismVertices } from '../raytrace'
import type { Level, Piece } from '../types'

const baseLevel: Level = {
  id: 't', name: 't', difficulty: 'easy', width: 400, height: 300,
  emitters: [], prisms: [], mirrors: [], targets: [], maxBounces: 8,
}

describe('ray tracer', () => {
  it('hits a target straight ahead', () => {
    const pieces: Piece[] = [
      { id: 'e', kind: 'emitter', pos: { x: 10, y: 150 }, dir: { x: 1, y: 0 } },
      { id: 't', kind: 'target', pos: { x: 300, y: 150 }, radius: 10 },
    ]
    const r = traceBeam(baseLevel, pieces)
    expect(r.hitTargets).toContain('t')
    expect(r.segments[0].endReason).toBe('target')
  })

  it('reflects off a mirror', () => {
    const pieces: Piece[] = [
      { id: 'e', kind: 'emitter', pos: { x: 50, y: 150 }, dir: { x: 1, y: 0 } },
      { id: 'm', kind: 'mirror', pos: { x: 200, y: 150 }, rotation: 90, length: 100 },
      { id: 't', kind: 'target', pos: { x: 100, y: 150 }, radius: 8 },
    ]
    const r = traceBeam(baseLevel, pieces)
    expect(r.hitTargets).toContain('t')
  })

  it('refracts through a prism', () => {
    const pieces: Piece[] = [
      { id: 'e', kind: 'emitter', pos: { x: 10, y: 150 }, dir: { x: 1, y: 0 } },
      { id: 'p', kind: 'prism', pos: { x: 200, y: 150 }, rotation: 0, shape: 'triangle', index: 1.5, size: 40 },
    ]
    const r = traceBeam(baseLevel, pieces)
    expect(r.segments.length).toBeGreaterThanOrEqual(3)
  })

  it('respects maxBounces', () => {
    const pieces: Piece[] = [
      { id: 'e', kind: 'emitter', pos: { x: 10, y: 150 }, dir: { x: 1, y: 0 } },
      { id: 'm1', kind: 'mirror', pos: { x: 200, y: 150 }, rotation: 45, length: 100 },
      { id: 'm2', kind: 'mirror', pos: { x: 200, y: 150 }, rotation: -45, length: 100 },
    ]
    const lvl = { ...baseLevel, maxBounces: 1 }
    const r = traceBeam(lvl, pieces)
    expect(r.segments.some(s => s.endReason === 'maxBounces')).toBe(true)
  })
})
