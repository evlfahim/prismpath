import { describe, it, expect } from 'vitest'
import { HANDCRAFTED_LEVELS, generateLevel, validateLevel } from '../levels'

describe('level schema', () => {
  it('handcrafted levels validate', () => {
    for (const l of HANDCRAFTED_LEVELS) {
      expect(validateLevel(l)).toEqual([])
    }
  })

  it('rejects invalid levels', () => {
    const bad = { id: '', name: '', difficulty: 'x' as any, width: 0, height: 0, emitters: [], prisms: [], mirrors: [], targets: [] }
    const errs = validateLevel(bad)
    expect(errs.length).toBeGreaterThan(0)
  })
})

describe('seeded generator', () => {
  it('is deterministic for same seed', () => {
    const a = generateLevel(42, 'medium')
    const b = generateLevel(42, 'medium')
    expect(a).toEqual(b)
  })

  it('differs across seeds', () => {
    const a = generateLevel(1, 'medium')
    const b = generateLevel(2, 'medium')
    expect(a.mirrors).not.toEqual(b.mirrors)
  })

  it('generates valid levels for all difficulties', () => {
    for (const d of ['easy', 'medium', 'hard', 'expert'] as const) {
      const l = generateLevel(7, d)
      expect(validateLevel(l)).toEqual([])
      expect(l.difficulty).toBe(d)
      expect(l.seed).toBe(7)
    }
  })
})

describe('level validation — extended', () => {
  it('flags duplicate ids', () => {
    const lvl = {
      id: 'x', name: 'x', difficulty: 'easy' as const, width: 100, height: 100,
      emitters: [{ id: 'e', kind: 'emitter' as const, pos: { x: 10, y: 10 }, dir: { x: 1, y: 0 } }],
      prisms: [], mirrors: [{ id: 'e', kind: 'mirror' as const, pos: { x: 50, y: 50 }, rotation: 0, length: 20 }],
      targets: [{ id: 't', kind: 'target' as const, pos: { x: 80, y: 80 }, radius: 5 }],
    }
    expect(validateLevel(lvl).some(e => e.includes('duplicate'))).toBe(true)
  })

  it('flags out-of-bounds pieces', () => {
    const lvl = {
      id: 'x', name: 'x', difficulty: 'easy' as const, width: 100, height: 100,
      emitters: [{ id: 'e', kind: 'emitter' as const, pos: { x: 10, y: 10 }, dir: { x: 1, y: 0 } }],
      prisms: [], mirrors: [],
      targets: [{ id: 't', kind: 'target' as const, pos: { x: 500, y: 80 }, radius: 5 }],
    }
    expect(validateLevel(lvl).some(e => e.includes('out of bounds'))).toBe(true)
  })

  it('flags bad prism index and non-positive sizes', () => {
    const lvl = {
      id: 'x', name: 'x', difficulty: 'easy' as const, width: 100, height: 100,
      emitters: [{ id: 'e', kind: 'emitter' as const, pos: { x: 10, y: 10 }, dir: { x: 1, y: 0 } }],
      prisms: [{ id: 'p', kind: 'prism' as const, pos: { x: 50, y: 50 }, rotation: 0, shape: 'triangle' as const, index: 1, size: 0 }],
      mirrors: [],
      targets: [{ id: 't', kind: 'target' as const, pos: { x: 80, y: 80 }, radius: 0 }],
    }
    const errs = validateLevel(lvl)
    expect(errs.some(e => e.includes('index'))).toBe(true)
    expect(errs.some(e => e.includes('size'))).toBe(true)
    expect(errs.some(e => e.includes('radius'))).toBe(true)
  })

  it('flags missing emitters and targets', () => {
    const lvl = {
      id: 'x', name: 'x', difficulty: 'easy' as const, width: 100, height: 100,
      emitters: [], prisms: [], mirrors: [], targets: [],
    }
    const errs = validateLevel(lvl)
    expect(errs.some(e => e.includes('emitter'))).toBe(true)
    expect(errs.some(e => e.includes('target'))).toBe(true)
  })
})

describe('generator determinism — extended', () => {
  it('same seed + difficulty is stable across many seeds', () => {
    for (const seed of [1, 7, 99, 12345]) {
      expect(generateLevel(seed, 'hard')).toEqual(generateLevel(seed, 'hard'))
    }
  })

  it('difficulty scales piece counts', () => {
    const easy = generateLevel(5, 'easy')
    const expert = generateLevel(5, 'expert')
    expect(expert.mirrors.length + expert.prisms.length).toBeGreaterThan(easy.mirrors.length + easy.prisms.length)
    expect(expert.targets.length).toBeGreaterThan(easy.targets.length)
  })

  it('generated levels stay within board bounds', () => {
    for (const d of ['easy', 'medium', 'hard', 'expert'] as const) {
      const l = generateLevel(11, d)
      for (const p of [...l.emitters, ...l.prisms, ...l.mirrors, ...l.targets]) {
        expect(p.pos.x).toBeGreaterThanOrEqual(0)
        expect(p.pos.x).toBeLessThanOrEqual(l.width)
        expect(p.pos.y).toBeGreaterThanOrEqual(0)
        expect(p.pos.y).toBeLessThanOrEqual(l.height)
      }
    }
  })
})
