/**
 * Scoring — pure, deterministic.
 * Score rewards winning, few moves, and a short beam path.
 */
import type { GameState } from './game'
import { currentPieces, isWon } from './game'
import { traceBeam } from './raytrace'
import { len } from './raytrace'

export interface ScoreBreakdown {
  won: boolean
  moves: number
  pathLength: number
  targetCount: number
  hitCount: number
  /** 0..1 efficiency: targets hit per move (capped at 1) */
  efficiency: number
  /** total score, integer >= 0 */
  score: number
}

export function computeScore(state: GameState): ScoreBreakdown {
  const pieces = currentPieces(state)
  const { segments, hitTargets } = traceBeam(state.level, pieces)
  const pathLength = segments.reduce((acc, s) => acc + len({ x: s.to.x - s.from.x, y: s.to.y - s.from.y }), 0)
  const required = state.level.targets.filter((t) => t.required !== false)
  const hitCount = required.filter((t) => hitTargets.includes(t.id)).length
  const won = isWon(state)
  const moves = state.moves
  const efficiency = moves <= 0 ? (won ? 1 : 0) : Math.min(1, hitCount / moves)

  let score = 0
  if (won) score += 500
  score += Math.round(efficiency * 300)
  score += Math.max(0, 200 - moves * 10)
  // shorter path = better, but only when won
  if (won) score += Math.max(0, Math.round(200 - pathLength / 20))

  return { won, moves, pathLength, targetCount: required.length, hitCount, efficiency, score }
}

/** Best-score comparison: returns true if `candidate` beats `best`. */
export function isBetterScore(candidate: number, best: number | null): boolean {
  return best === null || candidate > best
}
