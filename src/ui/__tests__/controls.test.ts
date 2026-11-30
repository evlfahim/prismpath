import { describe, it, expect } from 'vitest'
import { hitTest } from '../controls'
import type { Mirror, Prism, Target } from '../../core/types'

const prism: Prism = { id: 'p1', kind: 'prism', pos: { x: 100, y: 100 }, rotation: 0, shape: 'triangle', index: 1.5, size: 40 }
const mirror: Mirror = { id: 'm1', kind: 'mirror', pos: { x: 200, y: 100 }, rotation: 0, length: 80 }
const target: Target = { id: 't1', kind: 'target', pos: { x: 300, y: 100 }, radius: 12 }

describe('hitTest', () => {
  it('hits prism interior', () => {
    expect(hitTest([prism], { x: 100, y: 100 })?.id).toBe('p1')
  })
  it('hits mirror line', () => {
    expect(hitTest([mirror], { x: 200, y: 100 })?.id).toBe('m1')
  })
  it('hits target circle', () => {
    expect(hitTest([target], { x: 300, y: 100 })?.id).toBe('t1')
  })
  it('misses empty board', () => {
    expect(hitTest([prism, mirror, target], { x: 50, y: 50 })).toBeNull()
  })
})
