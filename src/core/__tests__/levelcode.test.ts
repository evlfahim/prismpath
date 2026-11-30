import { describe, it, expect } from 'vitest'
import { encodeLevelCode, decodeLevelCode } from '../levelcode'
import { HANDCRAFTED_LEVELS } from '../levels'

describe('level codes', () => {
  it('round-trips every handcrafted level', () => {
    for (const level of HANDCRAFTED_LEVELS) {
      const code = encodeLevelCode(level)
      expect(code.startsWith('PP1.')).toBe(true)
      const decoded = decodeLevelCode(code)
      expect(decoded.id).toBe(level.id)
      expect(decoded.name).toBe(level.name)
      expect(decoded.width).toBe(level.width)
      expect(decoded.emitters.length).toBe(level.emitters.length)
      expect(decoded.targets.length).toBe(level.targets.length)
    }
  })

  it('rejects garbage', () => {
    expect(() => decodeLevelCode('nope')).toThrow()
    expect(() => decodeLevelCode('PP1.!!!')).toThrow()
  })
})
