/**
 * Level schema, handcrafted levels, and a seeded procedural generator.
 * Deterministic: same seed + difficulty always yields the same level.
 */
import type { Difficulty, Level, Mirror, Prism, Target, Emitter, Vec } from './types'

// ---------- schema validation ----------

export function validateLevel(level: Level): string[] {
  const errors: string[] = []
  if (!level.id || typeof level.id !== 'string') errors.push('missing id')
  if (!level.name || typeof level.name !== 'string') errors.push('missing name')
  if (!(level.width > 0) || !(level.height > 0)) errors.push('board must be positive')
  if (!['easy', 'medium', 'hard', 'expert'].includes(level.difficulty)) errors.push('bad difficulty')
  if (!Array.isArray(level.emitters) || level.emitters.length === 0) errors.push('needs at least one emitter')
  if (!Array.isArray(level.targets) || level.targets.length === 0) errors.push('needs at least one target')

  const ids = new Set<string>()
  const checkPiece = (p: { id?: string; pos?: Vec }, label: string) => {
    if (!p.id) { errors.push(`${label} missing id`); return }
    if (ids.has(p.id)) errors.push(`duplicate id ${p.id}`)
    ids.add(p.id)
    if (!p.pos || typeof p.pos.x !== 'number' || typeof p.pos.y !== 'number') {
      errors.push(`${label} ${p.id} missing pos`)
      return
    }
    if (p.pos.x < 0 || p.pos.x > level.width || p.pos.y < 0 || p.pos.y > level.height) {
      errors.push(`${label} ${p.id} out of bounds`)
    }
  }
  for (const e of level.emitters ?? []) checkPiece(e, 'emitter')
  for (const p of level.prisms ?? []) {
    checkPiece(p, 'prism')
    if (p.index !== undefined && p.index <= 1) errors.push(`prism ${p.id} index must be > 1`)
    if (p.size !== undefined && p.size <= 0) errors.push(`prism ${p.id} size must be > 0`)
  }
  for (const m of level.mirrors ?? []) {
    checkPiece(m, 'mirror')
    if (m.length !== undefined && m.length <= 0) errors.push(`mirror ${m.id} length must be > 0`)
  }
  for (const t of level.targets ?? []) {
    checkPiece(t, 'target')
    if (t.radius !== undefined && t.radius <= 0) errors.push(`target ${t.id} radius must be > 0`)
  }
  return errors
}

// ---------- handcrafted levels ----------

export const HANDCRAFTED_LEVELS: Level[] = [
  {
    id: 'first-light',
    name: 'First Light',
    difficulty: 'easy',
    width: 400,
    height: 300,
    emitters: [{ id: 'e1', kind: 'emitter', pos: { x: 40, y: 150 }, dir: { x: 1, y: 0 } }],
    prisms: [],
    mirrors: [{ id: 'm1', kind: 'mirror', pos: { x: 200, y: 150 }, rotation: 45, length: 80 }],
    targets: [{ id: 't1', kind: 'target', pos: { x: 200, y: 255 }, radius: 12, required: true }],
    maxBounces: 16,
  },
  {
    id: 'refraction',
    name: 'Refraction',
    difficulty: 'medium',
    width: 400,
    height: 300,
    emitters: [{ id: 'e1', kind: 'emitter', pos: { x: 40, y: 150 }, dir: { x: 1, y: 0 } }],
    prisms: [{ id: 'p1', kind: 'prism', pos: { x: 200, y: 150 }, rotation: 0, shape: 'triangle', index: 1.5, size: 40 }],
    mirrors: [],
    targets: [{ id: 't1', kind: 'target', pos: { x: 330, y: 245 }, radius: 14, required: true }],
    maxBounces: 16,
  },
  {
    id: 'double-beam',
    name: 'Double Beam',
    difficulty: 'hard',
    width: 400,
    height: 300,
    emitters: [
      { id: 'e1', kind: 'emitter', pos: { x: 40, y: 150 }, dir: { x: 1, y: 0 } },
      { id: 'e2', kind: 'emitter', pos: { x: 40, y: 40 }, dir: { x: 1, y: 0 } },
    ],
    prisms: [],
    mirrors: [
      { id: 'm1', kind: 'mirror', pos: { x: 160, y: 150 }, rotation: 45, length: 70 },
      { id: 'm2', kind: 'mirror', pos: { x: 160, y: 250 }, rotation: 0, length: 70 },
      { id: 'm3', kind: 'mirror', pos: { x: 300, y: 40 }, rotation: 45, length: 60 },
    ],
    targets: [
      { id: 't1', kind: 'target', pos: { x: 330, y: 250 }, radius: 12, required: true },
      { id: 't2', kind: 'target', pos: { x: 300, y: 160 }, radius: 12, required: true },
    ],
    maxBounces: 24,
  },
]

// ---------- seeded generator ----------

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const DIFFICULTY_CONFIG: Record<Difficulty, { mirrors: number; prisms: number; targets: number }> = {
  easy: { mirrors: 1, prisms: 0, targets: 1 },
  medium: { mirrors: 2, prisms: 1, targets: 2 },
  hard: { mirrors: 3, prisms: 1, targets: 2 },
  expert: { mirrors: 4, prisms: 2, targets: 3 },
}

export function generateLevel(seed: number, difficulty: Difficulty = 'medium'): Level {
  const rng = mulberry32(seed)
  const cfg = DIFFICULTY_CONFIG[difficulty]
  const width = 400
  const height = 300

  const emitterY = 60 + Math.floor(rng() * (height - 120))
  const emitters: Emitter[] = [
    { id: 'e1', kind: 'emitter', pos: { x: 40, y: emitterY }, dir: { x: 1, y: 0 } },
  ]

  const mirrors: Mirror[] = []
  for (let i = 0; i < cfg.mirrors; i++) {
    mirrors.push({
      id: `m${i + 1}`,
      kind: 'mirror',
      pos: { x: 120 + Math.floor(rng() * 220), y: 50 + Math.floor(rng() * (height - 100)) },
      rotation: [0, 45, 90, 135][Math.floor(rng() * 4)],
      length: 50 + Math.floor(rng() * 40),
    })
  }

  const prisms: Prism[] = []
  for (let i = 0; i < cfg.prisms; i++) {
    prisms.push({
      id: `p${i + 1}`,
      kind: 'prism',
      pos: { x: 120 + Math.floor(rng() * 220), y: 50 + Math.floor(rng() * (height - 100)) },
      rotation: Math.floor(rng() * 360),
      shape: rng() < 0.7 ? 'triangle' : 'trapezoid',
      index: 1.4 + Math.round(rng() * 10) / 10,
      size: 30 + Math.floor(rng() * 20),
    })
  }

  const targets: Target[] = []
  for (let i = 0; i < cfg.targets; i++) {
    targets.push({
      id: `t${i + 1}`,
      kind: 'target',
      pos: { x: 300 + Math.floor(rng() * 80), y: 40 + Math.floor(rng() * (height - 80)) },
      radius: 12,
      required: true,
    })
  }

  return {
    id: `gen-${difficulty}-${seed}`,
    name: `Generated ${difficulty} (seed ${seed})`,
    difficulty,
    width,
    height,
    emitters,
    prisms,
    mirrors,
    targets,
    maxBounces: 32,
    seed,
  }
}
