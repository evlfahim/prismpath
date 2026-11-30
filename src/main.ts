import { HANDCRAFTED_LEVELS } from './core/levels'
import { traceBeam } from './core/raytrace'
import type { Mirror, Piece, Prism, Vec } from './core/types'
import { renderScene, fitCanvas } from './ui/renderer'
import { attachControls } from './ui/controls'

const app = document.querySelector<HTMLDivElement>('#app')
if (app) {
  app.innerHTML = `
    <header>
      <h1>PrismPath</h1>
      <p class="tagline">Bend light through prisms and mirrors.</p>
    </header>
    <main class="stage">
      <canvas id="board" tabindex="0" role="application" aria-label="PrismPath board. Use arrow keys to rotate the selected prism or mirror. Click empty board to place a mirror. Right-click a mirror to remove it."></canvas>
    </main>
    <footer><span id="status" aria-live="polite"></span></footer>
    <p class="hint">Drag a prism/mirror to rotate it · click empty board to place a mirror · right-click / Delete to remove · arrows rotate, Enter rotates 45°, Esc deselects</p>
  `
}

const canvas = document.querySelector<HTMLCanvasElement>('#board')
const status = document.querySelector<HTMLSpanElement>('#status')
const level = HANDCRAFTED_LEVELS[0]
const pieces: Piece[] = [
  ...level.emitters, ...level.prisms, ...level.mirrors, ...level.targets,
]
let selectedId: string | null = null
let mirrorCounter = 0

function draw(phase: number) {
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const { segments, hitTargets } = traceBeam(level, pieces)
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  renderScene(ctx, level, pieces, segments, { hitTargets, phase, reducedMotion: reduced, highlightId: selectedId ?? undefined })
  if (status) {
    const required = level.targets.filter((t) => t.required !== false)
    const won = required.every((t) => hitTargets.includes(t.id))
    const sel = pieces.find((p) => p.id === selectedId)
    const selText = sel ? ` · selected ${sel.kind} ${sel.id} (${Math.round((sel as Prism | Mirror).rotation ?? 0)}°)` : ''
    status.textContent = (won ? 'Level complete!' : `Hit ${hitTargets.length}/${required.length} targets`) + selText
  }
}

function resize() {
  if (!canvas) return
  fitCanvas(canvas, level)
  draw(performance.now() / 1000)
}

function rotatePiece(id: string, rotation: number) {
  const piece = pieces.find((p) => p.id === id)
  if (!piece || (piece.kind !== 'prism' && piece.kind !== 'mirror')) return
  piece.rotation = ((rotation % 360) + 360) % 360
  draw(performance.now() / 1000)
}

function placeMirror(pos: Vec) {
  const mirror: Mirror = {
    id: `mirror-${++mirrorCounter}`,
    kind: 'mirror',
    pos: { x: Math.max(0, Math.min(level.width, pos.x)), y: Math.max(0, Math.min(level.height, pos.y)) },
    rotation: 0,
    length: 80,
  }
  pieces.push(mirror)
  selectedId = mirror.id
  draw(performance.now() / 1000)
}

function removeMirror(id: string) {
  const idx = pieces.findIndex((p) => p.id === id && p.kind === 'mirror')
  if (idx === -1) return
  pieces.splice(idx, 1)
  if (selectedId === id) selectedId = null
  draw(performance.now() / 1000)
}

void (canvas ? attachControls({
  canvas,
  getPieces: () => pieces,
  getBoardSize: () => ({ width: level.width, height: level.height }),
  onRotate: rotatePiece,
  onPlaceMirror: placeMirror,
  onRemoveMirror: removeMirror,
  onSelect: (id) => { selectedId = id; draw(performance.now() / 1000) },
  getSelectedId: () => selectedId,
}) : null)

resize()
window.addEventListener('resize', resize)

const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
if (!reduced) {
  let raf = 0
  const loop = (t: number) => {
    draw(t / 1000)
    raf = requestAnimationFrame(loop)
  }
  raf = requestAnimationFrame(loop)
  window.addEventListener('beforeunload', () => cancelAnimationFrame(raf))
}
