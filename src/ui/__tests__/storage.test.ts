import { describe, it, expect } from 'vitest'
import { loadBestScore, saveBestScore, type StorageLike } from '../storage'

function memStorage(): StorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>()
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v) }
}

describe('storage', () => {
  it('saves and loads best score, only improving', () => {
    const s = memStorage()
    expect(loadBestScore('lvl', s)).toBeNull()
    expect(saveBestScore('lvl', { score: 100, moves: 3, pathLength: 50, date: 'd' }, s)).toBe(true)
    expect(saveBestScore('lvl', { score: 50, moves: 2, pathLength: 40, date: 'd' }, s)).toBe(false)
    expect(loadBestScore('lvl', s)?.score).toBe(100)
    expect(saveBestScore('lvl', { score: 150, moves: 2, pathLength: 40, date: 'd' }, s)).toBe(true)
    expect(loadBestScore('lvl', s)?.score).toBe(150)
  })

  it('handles missing storage', () => {
    expect(loadBestScore('lvl', null)).toBeNull()
    expect(saveBestScore('lvl', { score: 1, moves: 0, pathLength: 0, date: 'd' }, null)).toBe(false)
  })
})
