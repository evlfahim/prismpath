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
