import { describe, it, expect } from 'vitest'
import { renderScene } from '../renderer'
import { HANDCRAFTED_LEVELS } from '../../core/levels'
import { traceBeam } from '../../core/raytrace'
import type { Piece } from '../../core/types'

function makeCtx() {
  const calls: string[] = []
  const grad = { addColorStop: () => {} }
  const ctx: any = new Proxy({}, {
    get(_t, prop) {
      if (prop === 'createLinearGradient') return () => grad
      if (prop === 'measureText') return () => ({ width: 0 })
      return (..._a: any[]) => { calls.push(String(prop)) }
    },
    set() { return true },
  })
  return { ctx, calls }
}

describe('renderer', () => {
  it('draws a scene without throwing', () => {
    const level = HANDCRAFTED_LEVELS[0]
    const pieces: Piece[] = [
      ...level.emitters, ...level.prisms, ...level.mirrors, ...level.targets,
    ]
    const { segments, hitTargets } = traceBeam(level, pieces)
    const { ctx, calls } = makeCtx()
    renderScene(ctx, level, pieces, segments, { hitTargets, phase: 0.25 })
    expect(calls).toContain('fillRect')
    expect(calls).toContain('stroke')
  })

  it('handles empty beam', () => {
    const level = HANDCRAFTED_LEVELS[0]
    const { ctx } = makeCtx()
    renderScene(ctx, level, [], [], {})
  })
})

describe('high-contrast mode', () => {
  it('renders without throwing', () => {
    const { ctx } = makeCtx()
    const level = HANDCRAFTED_LEVELS[0]
    const pieces: Piece[] = [
      { id: 'e', kind: 'emitter', pos: { x: 10, y: 10 }, dir: { x: 1, y: 0 } },
      { id: 't', kind: 'target', pos: { x: 190, y: 10 }, radius: 6 },
    ]
    const beam = [{ from: { x: 10, y: 10 }, to: { x: 190, y: 10 }, dir: { x: 1, y: 0 }, bounces: 0, endReason: 'edge' as const }]
    expect(() => renderScene(ctx, level, pieces, beam, { highContrast: true, reducedMotion: true })).not.toThrow()
  })
})
