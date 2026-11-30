/**
 * PrismPath core types — dependency-free, deterministic.
 * All coordinates are in board units (pixels at render time, abstract here).
 */

export interface Vec {
  x: number
  y: number
}

export type Direction = Vec // unit vector

export type PieceKind = 'emitter' | 'prism' | 'mirror' | 'target'

export interface BasePiece {
  id: string
  kind: PieceKind
  pos: Vec
}

export interface Emitter extends BasePiece {
  kind: 'emitter'
  dir: Direction
  color?: string
}

export type PrismShape = 'triangle' | 'trapezoid'

export interface Prism extends BasePiece {
  kind: 'prism'
  /** rotation in degrees, clockwise, around pos */
  rotation: number
  shape: PrismShape
  /** refractive index of the glass (>1) */
  index: number
  /** size in board units (edge length for triangle) */
  size: number
}

export interface Mirror extends BasePiece {
  kind: 'mirror'
  /** rotation in degrees, clockwise; mirror line runs along this axis */
  rotation: number
  /** length of the reflecting line in board units */
  length: number
}

export interface Target extends BasePiece {
  kind: 'target'
  radius: number
  color?: string
  /** whether this target must be hit for the level to be won */
  required?: boolean
}

export type Piece = Emitter | Prism | Mirror | Target

export type Difficulty = 'easy' | 'medium' | 'hard' | 'expert'

export interface Level {
  id: string
  name: string
  difficulty: Difficulty
  /** board width/height in board units */
  width: number
  height: number
  emitters: Emitter[]
  prisms: Prism[]
  mirrors: Mirror[]
  targets: Target[]
  /** guard against infinite bounce loops */
  maxBounces?: number
  /** seed used by the generator (handcrafted levels may omit) */
  seed?: number
}

export interface BeamSegment {
  from: Vec
  to: Vec
  dir: Direction
  /** number of bounces/refractions before this segment */
  bounces: number
  /** what terminated this segment */
  endReason: 'target' | 'edge' | 'maxBounces' | 'absorbed' | 'none'
}

export type GameStatus = 'playing' | 'won' | 'lost'

export interface GameState {
  level: Level
  /** mutable copies of pieces (mirrors may be placed/removed) */
  pieces: Piece[]
  /** beam segments computed from current pieces */
  beam: BeamSegment[]
  /** ids of targets currently hit */
  hitTargets: string[]
  moves: number
  status: GameStatus
  /** undo stack of piece-state snapshots */
  history: Piece[][]
  /** replay/step-through cursor (index into history) */
  replayIndex: number
}

export interface GameSnapshot {
  pieces: Piece[]
  moves: number
}

export interface LevelCode {
  v: 1
  level: Level
}
