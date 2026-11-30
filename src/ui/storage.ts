/**
 * Best-score persistence — thin wrapper over localStorage (injectable for tests).
 */
export interface ScoreRecord {
  score: number
  moves: number
  pathLength: number
  date: string
}

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

const KEY_PREFIX = 'prismpath:best:'

function defaultStorage(): StorageLike | null {
  try {
    if (typeof localStorage !== 'undefined') return localStorage
  } catch { /* ignore */ }
  return null
}

export function loadBestScore(levelId: string, storage: StorageLike | null = defaultStorage()): ScoreRecord | null {
  if (!storage) return null
  try {
    const raw = storage.getItem(KEY_PREFIX + levelId)
    if (!raw) return null
    const parsed = JSON.parse(raw) as ScoreRecord
    if (typeof parsed?.score !== 'number') return null
    return parsed
  } catch {
    return null
  }
}

export function saveBestScore(levelId: string, record: ScoreRecord, storage: StorageLike | null = defaultStorage()): boolean {
  if (!storage) return false
  const existing = loadBestScore(levelId, storage)
  if (existing && record.score <= existing.score) return false
  try {
    storage.setItem(KEY_PREFIX + levelId, JSON.stringify(record))
    return true
  } catch {
    return false
  }
}
