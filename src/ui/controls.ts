/**
 * Pointer/touch/keyboard controls for PrismPath.
 * Pure interaction layer: hit-testing + event wiring. Game state stays in the caller.
 */
import type { Mirror, Piece, Vec } from '../core/types'
import { prismVertices } from '../core/raytrace'

export interface ControlsOptions {
  canvas: HTMLCanvasElement
  /** current pieces (read-only view) */
  getPieces: () => Piece[]
  /** board units per CSS pixel scale (canvas.width / level.width) */
  getBoardSize: () => { width: number; height: number }
  onRotate: (id: string, rotation: number) => void
  /** live rotation during a drag (no history push) */
  onRotateLive?: (id: string, rotation: number) => void
  onDragStart?: (id: string) => void
  onDragEnd?: () => void
  onPlaceMirror: (pos: Vec) => void
  onRemoveMirror: (id: string) => void
  onSelect: (id: string | null) => void
  getSelectedId: () => string | null
}

function distToSegment(p: Vec, a: Vec, b: Vec): number {
  const ab = { x: b.x - a.x, y: b.y - a.y }
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * ab.x + (p.y - a.y) * ab.y) / (ab.x * ab.x + ab.y * ab.y || 1)))
  const c = { x: a.x + ab.x * t, y: a.y + ab.y * t }
  return Math.hypot(p.x - c.x, p.y - c.y)
}

function pointInPolygon(p: Vec, poly: Vec[]): boolean {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside
  }
  return inside
}

function mirrorEnds(m: Mirror): [Vec, Vec] {
  const half = m.length / 2
  const r = (m.rotation * Math.PI) / 180
  const axis = { x: Math.cos(r), y: Math.sin(r) }
  return [
    { x: m.pos.x - axis.x * half, y: m.pos.y - axis.y * half },
    { x: m.pos.x + axis.x * half, y: m.pos.y + axis.y * half },
  ]
}

export function hitTest(pieces: Piece[], p: Vec): Piece | null {
  // mirrors first (thin), then prisms, then emitters/targets
  for (const piece of pieces) {
    if (piece.kind !== 'mirror') continue
    const [a, b] = mirrorEnds(piece)
    if (distToSegment(p, a, b) <= 12) return piece
  }
  for (const piece of pieces) {
    if (piece.kind !== 'prism') continue
    if (pointInPolygon(p, prismVertices(piece))) return piece
  }
  for (const piece of pieces) {
    if (piece.kind === 'emitter' && Math.hypot(p.x - piece.pos.x, p.y - piece.pos.y) <= 18) return piece
    if (piece.kind === 'target' && Math.hypot(p.x - piece.pos.x, p.y - piece.pos.y) <= piece.radius + 6) return piece
  }
  return null
}

function snap(deg: number, fine: boolean): number {
  const step = fine ? 1 : 15
  return Math.round(deg / step) * step
}

export function attachControls(opts: ControlsOptions): { destroy: () => void } {
  const { canvas } = opts
  let dragging: { id: string; moved: boolean } | null = null
  let lastPointer: Vec | null = null

  const toBoard = (e: PointerEvent | MouseEvent): Vec => {
    const rect = canvas.getBoundingClientRect()
    const size = opts.getBoardSize()
    return {
      x: ((e.clientX - rect.left) / rect.width) * size.width,
      y: ((e.clientY - rect.top) / rect.height) * size.height,
    }
  }

  const onPointerDown = (e: PointerEvent) => {
    canvas.focus()
    const p = toBoard(e)
    const hit = hitTest(opts.getPieces(), p)
    if (e.button === 2) {
      if (hit?.kind === 'mirror') opts.onRemoveMirror(hit.id)
      return
    }
    if (hit) {
      opts.onSelect(hit.id)
      dragging = { id: hit.id, moved: false }
      lastPointer = p
      if (hit.kind === 'prism' || hit.kind === 'mirror') opts.onDragStart?.(hit.id)
      canvas.setPointerCapture?.(e.pointerId)
    } else {
      opts.onSelect(null)
      opts.onPlaceMirror(p)
    }
    e.preventDefault()
  }

  const onPointerMove = (e: PointerEvent) => {
    if (!dragging) return
    const p = toBoard(e)
    if (lastPointer && Math.hypot(p.x - lastPointer.x, p.y - lastPointer.y) > 2) dragging.moved = true
    lastPointer = p
    const piece = opts.getPieces().find((x) => x.id === dragging!.id)
    if (!piece || (piece.kind !== 'prism' && piece.kind !== 'mirror')) return
    const ang = (Math.atan2(p.y - piece.pos.y, p.x - piece.pos.x) * 180) / Math.PI
    const snapped = snap(ang, e.shiftKey)
    if (opts.onRotateLive) opts.onRotateLive(piece.id, snapped)
    else opts.onRotate(piece.id, snapped)
  }

  const onPointerUp = () => {
    if (dragging && (dragging.moved || true)) opts.onDragEnd?.()
    dragging = null
  }

  const onContextMenu = (e: MouseEvent) => e.preventDefault()

  const onKeyDown = (e: KeyboardEvent) => {
    const id = opts.getSelectedId()
    const piece = opts.getPieces().find((x) => x.id === id)
    if (e.key === 'Escape') { opts.onSelect(null); return }
    if (!piece) return
    if (piece.kind !== 'prism' && piece.kind !== 'mirror') return
    const fine = e.shiftKey
    const step = fine ? 1 : 15
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      opts.onRotate(piece.id, piece.rotation - step); e.preventDefault()
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      opts.onRotate(piece.id, piece.rotation + step); e.preventDefault()
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      if (piece.kind === 'mirror') opts.onRemoveMirror(piece.id)
      e.preventDefault()
    } else if (e.key === 'Enter' || e.key === ' ') {
      opts.onRotate(piece.id, piece.rotation + 45); e.preventDefault()
    }
  }

  canvas.addEventListener('pointerdown', onPointerDown)
  canvas.addEventListener('pointermove', onPointerMove)
  canvas.addEventListener('pointerup', onPointerUp)
  canvas.addEventListener('pointercancel', onPointerUp)
  canvas.addEventListener('contextmenu', onContextMenu)
  canvas.addEventListener('keydown', onKeyDown)

  return {
    destroy: () => {
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerup', onPointerUp)
      canvas.removeEventListener('pointercancel', onPointerUp)
      canvas.removeEventListener('contextmenu', onContextMenu)
      canvas.removeEventListener('keydown', onKeyDown)
    },
  }
}
