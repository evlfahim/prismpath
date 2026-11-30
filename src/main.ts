import './style.css'
import { HANDCRAFTED_LEVELS, generateLevel } from './core/levels'
import type { Difficulty, Level } from './core/types'
import { traceBeam } from './core/raytrace'
import type { Mirror, Prism, Vec } from './core/types'
import {
  createGame, currentPieces, rotatePiece, rotatePieceLive, dragBaseline, commitDrag, placeMirror, removeMirror,
  undo, redo, reset, isWon, getHint, canUndo, canRedo, canStepBack, canStepForward, isReplaying, stepBack, stepForward,
  type GameState,
} from './core/game'
import type { Piece } from './core/types'
import { renderScene, fitCanvas } from './ui/renderer'
import { computeScore } from './core/scoring'
import { encodeLevelCode, decodeLevelCode } from './core/levelcode'
import { loadBestScore, saveBestScore } from './ui/storage'
import { attachControls } from './ui/controls'

const app = document.querySelector<HTMLDivElement>('#app')
if (app) {
  app.innerHTML = `
    <header>
      <h1>PrismPath</h1>
      <p class="tagline">Bend light through prisms and mirrors.</p>
    </header>
    <section class="picker" aria-label="Level picker">
      <label for="level-picker">Level</label>
      <select id="level-picker"></select>
      <span id="level-difficulty" class="difficulty" aria-hidden="true"></span>
    </section>
    <section class="code-load" aria-label="Load level code">
      <label for="level-code-input">Code</label>
      <input id="level-code-input" type="text" placeholder="Paste a level code (PP1.…)" autocomplete="off" spellcheck="false" />
      <button id="btn-load-code" type="button" title="Load the code in the input">Load</button>
      <button id="btn-paste-code" type="button" title="Paste from clipboard and load">Paste</button>
    </section>
    <main class="stage">
      <canvas id="board" tabindex="0" role="application" aria-label="PrismPath board. Use arrow keys to rotate the selected prism or mirror. Click empty board to place a mirror. Right-click a mirror to remove it."></canvas>
    </main>
    <div class="toolbar" role="toolbar" aria-label="Game controls">
      <button id="btn-undo" type="button" title="Undo (Ctrl+Z)">Undo</button>
      <button id="btn-redo" type="button" title="Redo (Ctrl+Shift+Z)">Redo</button>
      <button id="btn-reset" type="button" title="Reset level">Reset</button>
      <button id="btn-hint" type="button" title="Show hint">Hint</button>
      <button id="btn-step-back" type="button" title="Step back in replay">◀ Step</button>
      <button id="btn-step-fwd" type="button" title="Step forward in replay">Step ▶</button>
      <button id="btn-code" type="button" title="Copy shareable level code">Copy code</button>
      <button id="btn-replay-exit" type="button" title="Return to the latest state">Exit replay</button>
      <button id="btn-contrast" type="button" aria-pressed="false" title="Toggle high contrast">High contrast</button>
    </div>
    <div class="scorebar" aria-label="Score">
      <span id="score">Score: 0</span>
      <span id="best">Best: —</span>
    </div>
    <footer><span id="status" aria-live="polite"></span></footer>
    <p class="hint">Drag a prism/mirror to rotate it · click empty board to place a mirror · right-click / Delete to remove · arrows rotate, Enter rotates 45°, Esc deselects · Ctrl+Z undo · Ctrl+Shift+Z redo</p>
  `
}

const canvas = document.querySelector<HTMLCanvasElement>('#board')
const status = document.querySelector<HTMLSpanElement>('#status')
const GENERATED_SEED = 7
const GENERATED_DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard', 'expert']
const PICKER_LEVELS: Level[] = [
  ...HANDCRAFTED_LEVELS,
  ...GENERATED_DIFFICULTIES.map((d) => generateLevel(GENERATED_SEED, d)),
]
let level: Level = HANDCRAFTED_LEVELS[1] // 'refraction' — unwon on load
let game: GameState = createGame(level)

function loadLevel(next: Level) {
  level = next
  game = createGame(level)
  selectedId = null
  hintId = null
  mirrorCounter = 0
  const picker = document.querySelector<HTMLSelectElement>('#level-picker')
  if (picker) {
    const known = PICKER_LEVELS.some((l) => l.id === level.id)
    if (!known) {
      let custom = picker.querySelector<HTMLOptionElement>('option[value="__custom__"]')
      if (!custom) {
        custom = document.createElement('option')
        custom.value = '__custom__'
        picker.appendChild(custom)
      }
      custom.textContent = `${level.name} (${level.difficulty}) — pasted`
      picker.value = '__custom__'
    } else {
      picker.value = level.id
    }
  }
  const diff = document.querySelector<HTMLSpanElement>('#level-difficulty')
  if (diff) { diff.textContent = level.difficulty; diff.dataset.difficulty = level.difficulty }
  resize()
}

function loadLevelCodeFromInput() {
  const input = document.querySelector<HTMLInputElement>('#level-code-input')
  const code = input?.value.trim()
  if (!code) { if (status) status.textContent = 'Paste a level code first.'; return }
  try {
    const decoded = decodeLevelCode(code)
    loadLevel(decoded)
    if (status) status.textContent = `Loaded level code: ${decoded.name}`
  } catch (err) {
    if (status) status.textContent = `Invalid code: ${err instanceof Error ? err.message : String(err)}`
  }
}

async function pasteAndLoad() {
  try {
    const text = await navigator.clipboard.readText()
    const input = document.querySelector<HTMLInputElement>('#level-code-input')
    if (input) input.value = text.trim()
    loadLevelCodeFromInput()
  } catch {
    if (status) status.textContent = 'Clipboard unavailable — paste the code into the input and press Load.'
  }
}

function initPicker() {
  const picker = document.querySelector<HTMLSelectElement>('#level-picker')
  if (!picker) return
  picker.innerHTML = ''
  const hand = document.createElement('optgroup')
  hand.label = 'Handcrafted'
  for (const l of HANDCRAFTED_LEVELS) {
    const opt = document.createElement('option')
    opt.value = l.id; opt.textContent = `${l.name} (${l.difficulty})`
    hand.appendChild(opt)
  }
  const gen = document.createElement('optgroup')
  gen.label = `Generated (seed ${GENERATED_SEED})`
  for (const l of PICKER_LEVELS.slice(HANDCRAFTED_LEVELS.length)) {
    const opt = document.createElement('option')
    opt.value = l.id; opt.textContent = `${l.name} (${l.difficulty})`
    gen.appendChild(opt)
  }
  picker.appendChild(hand); picker.appendChild(gen)
  picker.addEventListener('change', () => {
    const next = PICKER_LEVELS.find((l) => l.id === picker.value)
    if (next) loadLevel(next)
  })
  picker.value = level.id
}
let selectedId: string | null = null
let mirrorCounter = 0
let hintId: string | null = null
let highContrast = window.matchMedia?.('(prefers-contrast: more)').matches ?? false

function draw(phase: number) {
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const pieces = currentPieces(game)
  const { segments, hitTargets } = traceBeam(level, pieces)
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  renderScene(ctx, level, pieces, segments, {
    hitTargets, phase, reducedMotion: reduced, highContrast,
    highlightId: selectedId ?? hintId ?? undefined,
  })
  const required = level.targets.filter((t) => t.required !== false)
  const won = required.every((t) => hitTargets.includes(t.id))
  if (status) {
    const replayTag = isReplaying(game) ? ' · replay' : ''
    const sel = pieces.find((p) => p.id === selectedId)
    const selText = sel ? ` · selected ${sel.kind} ${sel.id} (${Math.round((sel as Prism | Mirror).rotation ?? 0)}°)` : ''
    const hint = getHint(game)
    const hintText = hint ? ` · hint: ${hint.message}` : ''
    status.textContent = (won ? 'Level complete!' : `Hit ${hitTargets.length}/${required.length} targets`) + replayTag + selText + hintText
  }
  const score = computeScore(game)
  const scoreEl = document.querySelector<HTMLSpanElement>('#score')
  const bestEl = document.querySelector<HTMLSpanElement>('#best')
  if (scoreEl) scoreEl.textContent = `Score: ${score.score}`
  if (won) {
    saveBestScore(level.id, { score: score.score, moves: score.moves, pathLength: score.pathLength, date: new Date().toISOString() })
  }
  const best = loadBestScore(level.id)
  if (bestEl) bestEl.textContent = best ? `Best: ${best.score}` : 'Best: —'
  updateToolbar()
}

function updateToolbar() {
  const undoBtn = document.querySelector<HTMLButtonElement>('#btn-undo')
  const redoBtn = document.querySelector<HTMLButtonElement>('#btn-redo')
  const resetBtn = document.querySelector<HTMLButtonElement>('#btn-reset')
  const hintBtn = document.querySelector<HTMLButtonElement>('#btn-hint')
  const backBtn = document.querySelector<HTMLButtonElement>('#btn-step-back')
  const fwdBtn = document.querySelector<HTMLButtonElement>('#btn-step-fwd')
  if (undoBtn) undoBtn.disabled = !canUndo(game)
  if (redoBtn) redoBtn.disabled = !canRedo(game)
  if (resetBtn) resetBtn.disabled = game.snapshots.length <= 1 && game.replayIndex === 0
  if (backBtn) backBtn.disabled = !canStepBack(game)
  if (fwdBtn) fwdBtn.disabled = !canStepForward(game)
  const replayExit = document.querySelector<HTMLButtonElement>('#btn-replay-exit')
  if (replayExit) replayExit.disabled = !isReplaying(game)
  if (hintBtn) hintBtn.disabled = isWon(game)
}

function resize() {
  if (!canvas) return
  fitCanvas(canvas, level)
  draw(performance.now() / 1000)
}

let dragBaselinePieces: Piece[] | null = null

function rotatePieceUI(id: string, rotation: number) {
  game = rotatePiece(game, id, rotation)
  hintId = null
  draw(performance.now() / 1000)
}

function rotatePieceLiveUI(id: string, rotation: number) {
  game = rotatePieceLive(game, id, rotation)
  hintId = null
  draw(performance.now() / 1000)
}

function onDragStartUI() {
  dragBaselinePieces = dragBaseline(game)
}

function onDragEndUI() {
  if (dragBaselinePieces) {
    game = commitDrag(game, dragBaselinePieces)
    dragBaselinePieces = null
  }
  hintId = null
  draw(performance.now() / 1000)
}

function placeMirrorUI(pos: Vec) {
  game = placeMirror(game, pos, `mirror-${++mirrorCounter}`)
  selectedId = `mirror-${mirrorCounter}`
  hintId = null
  draw(performance.now() / 1000)
}

function removeMirrorUI(id: string) {
  game = removeMirror(game, id)
  if (selectedId === id) selectedId = null
  hintId = null
  draw(performance.now() / 1000)
}

function doUndo() { game = undo(game); hintId = null; draw(performance.now() / 1000) }
function doRedo() { game = redo(game); hintId = null; draw(performance.now() / 1000) }
function doReset() { game = reset(game); selectedId = null; hintId = null; draw(performance.now() / 1000) }
function doHint() {
  const hint = getHint(game)
  hintId = hint?.pieceId ?? null
  draw(performance.now() / 1000)
}
function doStepBack() { game = stepBack(game); draw(performance.now() / 1000) }
function doStepFwd() { game = stepForward(game); draw(performance.now() / 1000) }
function doExitReplay() { if (game.replayCursor !== null) { game = { ...game, replayCursor: null }; draw(performance.now() / 1000) } }

document.querySelector('#btn-undo')?.addEventListener('click', doUndo)
document.querySelector('#btn-redo')?.addEventListener('click', doRedo)
document.querySelector('#btn-reset')?.addEventListener('click', doReset)
document.querySelector('#btn-hint')?.addEventListener('click', doHint)
document.querySelector('#btn-step-back')?.addEventListener('click', doStepBack)
document.querySelector('#btn-step-fwd')?.addEventListener('click', doStepFwd)
document.querySelector('#btn-replay-exit')?.addEventListener('click', doExitReplay)
document.querySelector('#btn-load-code')?.addEventListener('click', loadLevelCodeFromInput)
document.querySelector('#btn-paste-code')?.addEventListener('click', () => { void pasteAndLoad() })
document.querySelector('#level-code-input')?.addEventListener('keydown', (e) => { if ((e as KeyboardEvent).key === 'Enter') loadLevelCodeFromInput() })
document.querySelector('#btn-code')?.addEventListener('click', async () => {
  const code = encodeLevelCode(level)
  try { await navigator.clipboard.writeText(code); if (status) status.textContent = `Level code copied: ${code}` }
  catch { if (status) status.textContent = `Level code: ${code}` }
})

window.addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); doUndo() }
  else if (e.ctrlKey && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) { e.preventDefault(); doRedo() }
})

void (canvas ? attachControls({
  canvas,
  getPieces: () => currentPieces(game),
  getBoardSize: () => ({ width: level.width, height: level.height }),
  onRotate: rotatePieceUI,
  onRotateLive: rotatePieceLiveUI,
  onDragStart: onDragStartUI,
  onDragEnd: onDragEndUI,
  onPlaceMirror: placeMirrorUI,
  onRemoveMirror: removeMirrorUI,
  onSelect: (id) => { selectedId = id; draw(performance.now() / 1000) },
  getSelectedId: () => selectedId,
}) : null)

initPicker()
loadLevel(level)
window.addEventListener('resize', resize)

const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
const contrastBtn = document.querySelector<HTMLButtonElement>('#btn-contrast')
function syncContrastBtn() {
  if (contrastBtn) { contrastBtn.setAttribute('aria-pressed', String(highContrast)); contrastBtn.textContent = highContrast ? 'High contrast ✓' : 'High contrast' }
  document.documentElement.classList.toggle('high-contrast', highContrast)
}
syncContrastBtn()
contrastBtn?.addEventListener('click', () => { highContrast = !highContrast; syncContrastBtn(); draw(performance.now() / 1000) })
window.matchMedia?.('(prefers-contrast: more)').addEventListener?.('change', (e) => { if (e.matches) { highContrast = true; syncContrastBtn(); draw(performance.now() / 1000) } })
window.matchMedia?.('(prefers-reduced-motion: reduce)').addEventListener?.('change', () => draw(performance.now() / 1000))

if (!reduced) {
  let raf = 0
  const loop = (t: number) => {
    draw(t / 1000)
    raf = requestAnimationFrame(loop)
  }
  raf = requestAnimationFrame(loop)
  window.addEventListener('beforeunload', () => cancelAnimationFrame(raf))
}
