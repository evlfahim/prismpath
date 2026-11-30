import { HANDCRAFTED_LEVELS } from './core/levels'
import { traceBeam } from './core/raytrace'
import type { Piece } from './core/types'
import { renderScene, fitCanvas } from './ui/renderer'

const app = document.querySelector<HTMLDivElement>('#app')
if (app) {
  app.innerHTML = `
    <header>
      <h1>PrismPath</h1>
      <p class="tagline">Bend light through prisms and mirrors.</p>
    </header>
    <main class="stage">
      <canvas id="board" aria-label="PrismPath board"></canvas>
    </main>
    <footer><span id="status"></span></footer>
  `
}

const canvas = document.querySelector<HTMLCanvasElement>('#board')
const status = document.querySelector<HTMLSpanElement>('#status')
const level = HANDCRAFTED_LEVELS[0]
const pieces: Piece[] = [
  ...level.emitters, ...level.prisms, ...level.mirrors, ...level.targets,
]

function draw(phase: number) {
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const { segments, hitTargets } = traceBeam(level, pieces)
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  renderScene(ctx, level, pieces, segments, { hitTargets, phase, reducedMotion: reduced })
  if (status) {
    const required = level.targets.filter((t) => t.required !== false)
    const won = required.every((t) => hitTargets.includes(t.id))
    status.textContent = won ? 'Level complete!' : `Hit ${hitTargets.length}/${required.length} targets`
  }
}

function resize() {
  if (!canvas) return
  fitCanvas(canvas, level)
  draw(performance.now() / 1000)
}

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
