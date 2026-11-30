/**
 * Pure ray tracer — dependency-free, deterministic.
 * Traces beams from emitters through prisms/mirrors to targets/edges.
 */
import type {
  BeamSegment,
  Emitter,
  Level,
  Mirror,
  Piece,
  Prism,
  Target,
  Vec,
} from './types'

const EPS = 1e-6

// ---------- vector helpers ----------

export function v(x: number, y: number): Vec {
  return { x, y }
}

export function add(a: Vec, b: Vec): Vec {
  return { x: a.x + b.x, y: a.y + b.y }
}

export function sub(a: Vec, b: Vec): Vec {
  return { x: a.x - b.x, y: a.y - b.y }
}

export function scale(a: Vec, s: number): Vec {
  return { x: a.x * s, y: a.y * s }
}

export function dot(a: Vec, b: Vec): number {
  return a.x * b.x + a.y * b.y
}

export function len(a: Vec): number {
  return Math.hypot(a.x, a.y)
}

export function norm(a: Vec): Vec {
  const l = len(a)
  if (l < EPS) return { x: 0, y: 0 }
  return { x: a.x / l, y: a.y / l }
}

export function rot(v: Vec, deg: number): Vec {
  const r = (deg * Math.PI) / 180
  const c = Math.cos(r)
  const s = Math.sin(r)
  return { x: v.x * c - v.y * s, y: v.x * s + v.y * c }
}

// ---------- geometry ----------

function raySegment(origin: Vec, dir: Vec, a: Vec, b: Vec): number | null {
  const d = sub(b, a)
  const denom = dir.x * d.y - dir.y * d.x
  if (Math.abs(denom) < EPS) return null
  const t = ((a.x - origin.x) * d.y - (a.y - origin.y) * d.x) / denom
  const u = ((a.x - origin.x) * dir.y - (a.y - origin.y) * dir.x) / denom
  if (t > EPS && u >= -EPS && u <= 1 + EPS) return t
  return null
}

function rayCircle(origin: Vec, dir: Vec, c: Vec, r: number): number | null {
  const oc = sub(origin, c)
  const b = dot(oc, dir)
  const cc = dot(oc, oc) - r * r
  if (cc > 0 && b > 0) return null // origin outside, moving away
  const disc = b * b - cc
  if (disc < 0) return null
  const sq = Math.sqrt(disc)
  const t1 = -b - sq
  const t2 = -b + sq
  const t = t1 > EPS ? t1 : t2
  return t > EPS ? t : null
}

export function prismVertices(p: Prism): Vec[] {
  const s = p.size
  let local: Vec[]
  if (p.shape === 'triangle') {
    local = [
      { x: 0, y: -s },
      { x: s * 0.866, y: s * 0.5 },
      { x: -s * 0.866, y: s * 0.5 },
    ]
  } else {
    // isosceles trapezoid
    local = [
      { x: -s * 0.45, y: -s * 0.5 },
      { x: s * 0.45, y: -s * 0.5 },
      { x: s * 0.7, y: s * 0.5 },
      { x: -s * 0.7, y: s * 0.5 },
    ]
  }
  return local.map((v) => add(p.pos, rot(v, p.rotation)))
}

function mirrorSegment(m: Mirror): [Vec, Vec] {
  const half = m.length / 2
  const axis = rot({ x: 1, y: 0 }, m.rotation)
  return [
    sub(m.pos, scale(axis, half)),
    add(m.pos, scale(axis, half)),
  ]
}

function edgeNormal(a: Vec, b: Vec, dir: Vec): Vec {
  // normal of edge a->b, oriented so it points against dir
  const d = sub(b, a)
  let n = { x: d.y, y: -d.x }
  n = norm(n)
  if (dot(n, dir) > 0) n = scale(n, -1)
  return n
}

function refract(dir: Vec, normal: Vec, eta: number): { dir: Vec; totalInternal: boolean } {
  // normal points against dir (dot(dir, normal) < 0)
  const cosI = -dot(dir, normal)
  const sin2T = eta * eta * (1 - cosI * cosI)
  if (sin2T > 1) {
    // total internal reflection
    const r = scale(dir, -1)
    const refl = sub(r, scale(normal, 2 * dot(r, normal)))
    return { dir: norm(refl), totalInternal: true }
  }
  const cosT = Math.sqrt(Math.max(0, 1 - sin2T))
  const out = add(
    scale(dir, eta),
    scale(normal, eta * cosI - cosT),
  )
  return { dir: norm(out), totalInternal: false }
}

function reflect(dir: Vec, normal: Vec): Vec {
  // normal points against dir
  const r = sub(dir, scale(normal, 2 * dot(dir, normal)))
  return norm(r)
}

// ---------- tracing ----------

export interface TraceResult {
  segments: BeamSegment[]
  hitTargets: string[]
  /** what terminated the beam (last hit), for hints */
  lastHit?: { kind: 'target' | 'edge' | 'maxBounces' }
  /** id of the last piece the beam interacted with before termination */
  lastPieceId?: string
}

interface Hit {
  t: number
  kind: 'target' | 'mirror' | 'prism' | 'edge'
  target?: Target
  mirror?: Mirror
  prism?: Prism
  edge?: 'left' | 'right' | 'top' | 'bottom'
}

function boardEdgeHit(origin: Vec, dir: Vec, level: Level): Hit | null {
  let best: Hit | null = null
  const candidates: Array<[number, 'left' | 'right' | 'top' | 'bottom']> = []
  if (dir.x > EPS) candidates.push([(level.width - origin.x) / dir.x, 'right'])
  if (dir.x < -EPS) candidates.push([(0 - origin.x) / dir.x, 'left'])
  if (dir.y > EPS) candidates.push([(level.height - origin.y) / dir.y, 'bottom'])
  if (dir.y < -EPS) candidates.push([(0 - origin.y) / dir.y, 'top'])
  for (const [t, edge] of candidates) {
    if (t > EPS && (!best || t < best.t)) best = { t, kind: 'edge', edge }
  }
  return best
}

function nearestHit(origin: Vec, dir: Vec, level: Level, pieces: Piece[]): Hit | null {
  let best: Hit | null = null
  const consider = (h: Hit) => {
    if (!best || h.t < best.t) best = h
  }
  for (const p of pieces) {
    if (p.kind === 'target') {
      const t = rayCircle(origin, dir, p.pos, p.radius)
      if (t !== null) consider({ t, kind: 'target', target: p })
    } else if (p.kind === 'mirror') {
      const [a, b] = mirrorSegment(p)
      const t = raySegment(origin, dir, a, b)
      if (t !== null) consider({ t, kind: 'mirror', mirror: p })
    } else if (p.kind === 'prism') {
      const verts = prismVertices(p)
      for (let i = 0; i < verts.length; i++) {
        const a = verts[i]
        const b = verts[(i + 1) % verts.length]
        const t = raySegment(origin, dir, a, b)
        if (t !== null) {
          // only count entry faces (ray approaching from outside)
          const n = edgeNormal(a, b, dir)
          if (dot(n, dir) < 0) consider({ t, kind: 'prism', prism: p })
          break // nearest face of this prism is enough
        }
      }
    }
  }
  const edge = boardEdgeHit(origin, dir, level)
  if (edge) consider(edge)
  return best
}

function prismEntry(origin: Vec, dir: Vec, prism: Prism): { t: number; edgeIndex: number } | null {
  const verts = prismVertices(prism)
  let best: { t: number; edgeIndex: number } | null = null
  for (let i = 0; i < verts.length; i++) {
    const a = verts[i]
    const b = verts[(i + 1) % verts.length]
    const t = raySegment(origin, dir, a, b)
    if (t !== null) {
      const n = edgeNormal(a, b, dir)
      if (dot(n, dir) < 0 && (!best || t < best.t)) best = { t, edgeIndex: i }
    }
  }
  return best
}

function prismExit(origin: Vec, dir: Vec, prism: Prism, entryEdge: number): { t: number; edgeIndex: number } | null {
  const verts = prismVertices(prism)
  let best: { t: number; edgeIndex: number } | null = null
  for (let i = 0; i < verts.length; i++) {
    if (i === entryEdge) continue
    const a = verts[i]
    const b = verts[(i + 1) % verts.length]
    const t = raySegment(origin, dir, a, b)
    if (t !== null && (!best || t < best.t)) best = { t, edgeIndex: i }
  }
  return best
}

function traceEmitter(emitter: Emitter, level: Level, pieces: Piece[]): TraceResult {
  const segments: BeamSegment[] = []
  const hitTargets: string[] = []
  let lastHit: TraceResult['lastHit'] | undefined
  let lastPieceId: string | undefined
  const maxBounces = level.maxBounces ?? 32
  let pos = { ...emitter.pos }
  let dir = norm(emitter.dir)
  let bounces = 0
  const maxIterations = 200

  for (let iter = 0; iter < maxIterations; iter++) {
    const hit = nearestHit(pos, dir, level, pieces)
    if (!hit) break

    if (hit.kind === 'target' && hit.target) {
      const to = add(pos, scale(dir, hit.t))
      segments.push({ from: pos, to, dir, bounces, endReason: 'target' })
      if (!hitTargets.includes(hit.target.id)) hitTargets.push(hit.target.id)
      lastHit = { kind: 'target' }
      lastPieceId = hit.target.id
      break
    }

    if (hit.kind === 'edge') {
      const to = add(pos, scale(dir, hit.t))
      segments.push({ from: pos, to, dir, bounces, endReason: 'edge' })
      lastHit = { kind: 'edge' }
      break
    }

    if (hit.kind === 'mirror' && hit.mirror) {
      const to = add(pos, scale(dir, hit.t))
      segments.push({ from: pos, to, dir, bounces, endReason: 'none' })
      lastPieceId = hit.mirror.id
      const [a, b] = mirrorSegment(hit.mirror)
      const n = edgeNormal(a, b, dir)
      dir = reflect(dir, n)
      pos = add(to, scale(dir, EPS * 10))
      bounces++
      if (bounces >= maxBounces) {
        segments.push({ from: pos, to: pos, dir, bounces, endReason: 'maxBounces' })
        lastHit = { kind: 'maxBounces' }
        break
      }
      continue
    }

    if (hit.kind === 'prism' && hit.prism) {
      const entry = prismEntry(pos, dir, hit.prism)
      if (!entry) break
      const entryPoint = add(pos, scale(dir, entry.t))
      segments.push({ from: pos, to: entryPoint, dir, bounces, endReason: 'none' })
      lastPieceId = hit.prism.id
      const verts = prismVertices(hit.prism)
      const a = verts[entry.edgeIndex]
      const b = verts[(entry.edgeIndex + 1) % verts.length]
      const n = edgeNormal(a, b, dir)
      const inside = refract(dir, n, 1 / hit.prism.index)
      // inside segment
      const exit = prismExit(entryPoint, inside.dir, hit.prism, entry.edgeIndex)
      if (!exit) break
      const exitPoint = add(entryPoint, scale(inside.dir, exit.t))
      segments.push({ from: entryPoint, to: exitPoint, dir: inside.dir, bounces, endReason: 'none' })
      const va = verts[exit.edgeIndex]
      const vb = verts[(exit.edgeIndex + 1) % verts.length]
      // outward normal at exit edge
      let outN = norm({ x: vb.y - va.y, y: -(vb.x - va.x) })
      if (dot(outN, inside.dir) < 0) outN = scale(outN, -1)
      // normal against dir for refract()
      const outNormal = scale(outN, -1)
      const outside = refract(inside.dir, outNormal, hit.prism.index)
      dir = outside.totalInternal ? reflect(inside.dir, outNormal) : outside.dir
      pos = add(exitPoint, scale(dir, EPS * 10))
      bounces++
      if (bounces >= maxBounces) {
        segments.push({ from: pos, to: pos, dir, bounces, endReason: 'maxBounces' })
        lastHit = { kind: 'maxBounces' }
        break
      }
      continue
    }
  }

  return { segments, hitTargets, lastHit, lastPieceId }
}

export function traceBeam(level: Level, pieces: Piece[]): TraceResult {
  const emitters = pieces.filter((p): p is Emitter => p.kind === 'emitter')
  const segments: BeamSegment[] = []
  const hitTargets: string[] = []
  let lastHit: TraceResult['lastHit'] | undefined
  let lastPieceId: string | undefined
  for (const e of emitters) {
    const r = traceEmitter(e, level, pieces)
    segments.push(...r.segments)
    for (const id of r.hitTargets) if (!hitTargets.includes(id)) hitTargets.push(id)
    if (r.lastHit) lastHit = r.lastHit
    if (r.lastPieceId) lastPieceId = r.lastPieceId
  }
  return { segments, hitTargets, lastHit, lastPieceId }
}
