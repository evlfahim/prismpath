/**
 * Canvas 2D renderer for PrismPath.
 * Pure drawing: takes a level, pieces, and beam segments, draws the scene.
 * No game logic lives here — the core engine owns physics.
 */
import type { BeamSegment, Level, Piece, Prism, Target, Vec } from '../core/types'
import { prismVertices } from '../core/raytrace'

export interface RenderOptions {
  /** device pixel ratio for crisp rendering */
  dpr?: number
  /** 0..1 animation phase for beam shimmer (ignored when reduced motion) */
  phase?: number
  reducedMotion?: boolean
  /** ids of targets currently hit */
  hitTargets?: string[]
  /** id of the piece currently highlighted (hint) */
  highlightId?: string
  /** high-contrast mode: thicker, brighter beam and stronger outlines */
  highContrast?: boolean
}

export interface CanvasSize {
  width: number
  height: number
}

const COLORS = {
  board: '#12141c',
  boardEdge: '#2a2e3d',
  grid: 'rgba(255,255,255,0.035)',
  beam: '#ffd166',
  beamCore: '#fff6dd',
  prismFill: 'rgba(120, 200, 255, 0.28)',
  prismStroke: '#8fd8ff',
  mirror: '#e8ecf5',
  mirrorBack: '#5a6072',
  emitter: '#ff8a5c',
  target: '#3ddc97',
  targetHit: '#7dffc4',
  targetMiss: '#3a4a44',
  text: '#e8eaf0',
}

function mirrorSegment(m: Extract<Piece, { kind: 'mirror' }>): [Vec, Vec] {
  const half = m.length / 2
  const r = (m.rotation * Math.PI) / 180
  const axis = { x: Math.cos(r), y: Math.sin(r) }
  return [
    { x: m.pos.x - axis.x * half, y: m.pos.y - axis.y * half },
    { x: m.pos.x + axis.x * half, y: m.pos.y + axis.y * half },
  ]
}

function drawBoard(ctx: CanvasRenderingContext2D, level: Level, highContrast = false) {
  ctx.fillStyle = COLORS.board
  ctx.fillRect(0, 0, level.width, level.height)

  // grid
  ctx.strokeStyle = COLORS.grid
  ctx.lineWidth = 1
  const step = 40
  ctx.beginPath()
  for (let x = step; x < level.width; x += step) {
    ctx.moveTo(x + 0.5, 0)
    ctx.lineTo(x + 0.5, level.height)
  }
  for (let y = step; y < level.height; y += step) {
    ctx.moveTo(0, y + 0.5)
    ctx.lineTo(level.width, y + 0.5)
  }
  ctx.stroke()

  // border
  ctx.strokeStyle = highContrast ? '#ffffff' : COLORS.boardEdge
  ctx.lineWidth = highContrast ? 4 : 2
  ctx.strokeRect(2, 2, level.width - 4, level.height - 4)
}

function drawTarget(ctx: CanvasRenderingContext2D, t: Target, hit: boolean, phase: number, reduced: boolean, highContrast = false) {
  const pulse = reduced ? 0 : Math.sin(phase * Math.PI * 2) * 0.5 + 0.5
  ctx.save()
  // outer ring
  ctx.beginPath()
  ctx.arc(t.pos.x, t.pos.y, t.radius + 4 + (hit ? pulse * 3 : 0), 0, Math.PI * 2)
  ctx.strokeStyle = highContrast ? '#ffffff' : (hit ? COLORS.targetHit : COLORS.targetMiss)
  ctx.lineWidth = highContrast ? 4 : 2
  ctx.stroke()
  // inner disc
  ctx.beginPath()
  ctx.arc(t.pos.x, t.pos.y, t.radius, 0, Math.PI * 2)
  ctx.fillStyle = hit ? COLORS.targetHit : COLORS.target
  ctx.globalAlpha = hit ? 0.95 : 0.55
  ctx.fill()
  ctx.globalAlpha = 1
  // crosshair
  ctx.strokeStyle = 'rgba(10,12,18,0.7)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(t.pos.x - t.radius * 0.5, t.pos.y)
  ctx.lineTo(t.pos.x + t.radius * 0.5, t.pos.y)
  ctx.moveTo(t.pos.x, t.pos.y - t.radius * 0.5)
  ctx.lineTo(t.pos.x, t.pos.y + t.radius * 0.5)
  ctx.stroke()
  ctx.restore()
}

function drawPrism(ctx: CanvasRenderingContext2D, p: Prism, highlighted: boolean) {
  const verts = prismVertices(p)
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(verts[0].x, verts[0].y)
  for (let i = 1; i < verts.length; i++) ctx.lineTo(verts[i].x, verts[i].y)
  ctx.closePath()
  const grad = ctx.createLinearGradient(verts[0].x, verts[0].y, p.pos.x, p.pos.y)
  grad.addColorStop(0, 'rgba(160,220,255,0.45)')
  grad.addColorStop(1, COLORS.prismFill)
  ctx.fillStyle = grad
  ctx.fill()
  ctx.strokeStyle = highlighted ? '#ffffff' : COLORS.prismStroke
  ctx.lineWidth = highlighted ? 3 : 2
  ctx.stroke()
  // inner facet line
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(verts[0].x, verts[0].y)
  ctx.lineTo(p.pos.x, p.pos.y)
  ctx.stroke()
  ctx.restore()
}

function drawMirror(ctx: CanvasRenderingContext2D, m: Extract<Piece, { kind: 'mirror' }>, highlighted: boolean) {
  const [a, b] = mirrorSegment(m)
  ctx.save()
  // backing
  ctx.strokeStyle = COLORS.mirrorBack
  ctx.lineWidth = 7
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(a.x, a.y)
  ctx.lineTo(b.x, b.y)
  ctx.stroke()
  // reflective face
  ctx.strokeStyle = highlighted ? '#ffffff' : COLORS.mirror
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(a.x, a.y)
  ctx.lineTo(b.x, b.y)
  ctx.stroke()
  // end caps
  ctx.fillStyle = COLORS.mirror
  for (const p of [a, b]) {
    ctx.beginPath()
    ctx.arc(p.x, p.y, 3, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

function drawEmitter(ctx: CanvasRenderingContext2D, e: Extract<Piece, { kind: 'emitter' }>) {
  const r = Math.atan2(e.dir.y, e.dir.x)
  ctx.save()
  ctx.translate(e.pos.x, e.pos.y)
  ctx.rotate(r)
  // body
  ctx.fillStyle = COLORS.emitter
  ctx.beginPath()
  ctx.arc(0, 0, 10, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#2a1408'
  ctx.lineWidth = 2
  ctx.stroke()
  // nozzle
  ctx.fillStyle = '#ffd9c2'
  ctx.beginPath()
  ctx.moveTo(8, -5)
  ctx.lineTo(18, 0)
  ctx.lineTo(8, 5)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawBeam(ctx: CanvasRenderingContext2D, beam: BeamSegment[], phase: number, reduced: boolean, highContrast = false) {
  if (beam.length === 0) return
  const shimmer = reduced ? 1 : 0.85 + 0.15 * Math.sin(phase * Math.PI * 2)
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  // outer glow pass
  ctx.shadowColor = highContrast ? '#ffffff' : COLORS.beam
  ctx.shadowBlur = (highContrast ? 18 : 14) * shimmer
  ctx.strokeStyle = highContrast ? '#ffe9a8' : COLORS.beam
  ctx.globalAlpha = highContrast ? 0.85 : 0.55 * shimmer
  ctx.lineWidth = highContrast ? 9 : 7
  ctx.beginPath()
  for (const s of beam) {
    if (s.from.x === s.to.x && s.from.y === s.to.y) continue
    ctx.moveTo(s.from.x, s.from.y)
    ctx.lineTo(s.to.x, s.to.y)
  }
  ctx.stroke()
  // core pass
  ctx.shadowBlur = 0
  ctx.globalAlpha = 1
  ctx.strokeStyle = highContrast ? '#ffffff' : COLORS.beamCore
  ctx.lineWidth = highContrast ? 4 : 2.5
  ctx.beginPath()
  for (const s of beam) {
    if (s.from.x === s.to.x && s.from.y === s.to.y) continue
    ctx.moveTo(s.from.x, s.from.y)
    ctx.lineTo(s.to.x, s.to.y)
  }
  ctx.stroke()
  ctx.restore()
}

export function renderScene(
  ctx: CanvasRenderingContext2D,
  level: Level,
  pieces: Piece[],
  beam: BeamSegment[],
  opts: RenderOptions = {},
) {
  const reduced = opts.reducedMotion ?? false
  const phase = opts.phase ?? 0
  const hit = new Set(opts.hitTargets ?? [])
  const hc = opts.highContrast ?? false

  ctx.clearRect(0, 0, level.width, level.height)
  drawBoard(ctx, level, hc)

  // targets under beam
  for (const p of pieces) {
    if (p.kind === 'target') drawTarget(ctx, p, hit.has(p.id), phase, reduced, hc)
  }

  drawBeam(ctx, beam, phase, reduced, hc)

  for (const p of pieces) {
    if (p.kind === 'prism') drawPrism(ctx, p, p.id === opts.highlightId)
    else if (p.kind === 'mirror') drawMirror(ctx, p, p.id === opts.highlightId)
    else if (p.kind === 'emitter') drawEmitter(ctx, p)
  }
}

/** Size a canvas element to fit its container while preserving board aspect. */
export function fitCanvas(canvas: HTMLCanvasElement, level: Level, dpr = window.devicePixelRatio || 1): CanvasSize {
  const parent = canvas.parentElement
  const availW = parent ? parent.clientWidth : level.width
  const availH = parent ? parent.clientHeight : level.height
  const scale = Math.min(availW / level.width, availH / level.height)
  const cssW = Math.max(1, Math.floor(level.width * scale))
  const cssH = Math.max(1, Math.floor(level.height * scale))
  canvas.style.width = `${cssW}px`
  canvas.style.height = `${cssH}px`
  canvas.width = Math.floor(cssW * dpr)
  canvas.height = Math.floor(cssH * dpr)
  const ctx = canvas.getContext('2d')
  if (ctx) ctx.setTransform((cssW * dpr) / level.width, 0, 0, (cssH * dpr) / level.height, 0, 0)
  return { width: cssW, height: cssH }
}
