/**
 * Shareable level codes — pure, deterministic.
 * Format: "PP1." + base64url(JSON({ v: 1, level: Level }))
 */
import type { Level, LevelCode } from './types'
import { validateLevel } from './levels'

const PREFIX = 'PP1.'

function b64encode(s: string): string {
  if (typeof btoa === 'function') return btoa(unescape(encodeURIComponent(s)))
  // minimal fallback (Node without Buffer types): encode UTF-8 manually
  const bytes = new TextEncoder().encode(s)
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
  let out = ''
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i], b = bytes[i + 1], c = bytes[i + 2]
    out += chars[a >> 2]
    out += chars[((a & 0x3) << 4) | ((b ?? 0) >> 4)]
    out += b === undefined ? '=' : chars[((b & 0xf) << 2) | ((c ?? 0) >> 6)]
    out += c === undefined ? '=' : chars[c & 0x3f]
  }
  return out
}
function b64decode(s: string): string {
  if (typeof atob === 'function') return decodeURIComponent(escape(atob(s)))
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
  const lookup = new Map([...chars].map((c, i) => [c, i]))
  const bytes: number[] = []
  let acc = 0, bits = 0
  for (const ch of s) {
    if (ch === '=') break
    const v = lookup.get(ch)
    if (v === undefined) continue
    acc = (acc << 6) | v; bits += 6
    if (bits >= 8) { bits -= 8; bytes.push((acc >> bits) & 0xff) }
  }
  return new TextDecoder().decode(new Uint8Array(bytes))
}

function toBase64Url(b64: string): string {
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
function fromBase64Url(s: string): string {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/')
  return b64 + '='.repeat((4 - (b64.length % 4)) % 4)
}

export function encodeLevelCode(level: Level): string {
  const code: LevelCode = { v: 1, level }
  return PREFIX + toBase64Url(b64encode(JSON.stringify(code)))
}

export function decodeLevelCode(code: string): Level {
  const trimmed = code.trim()
  if (!trimmed.startsWith(PREFIX)) throw new Error('Invalid level code: missing prefix')
  const b64 = fromBase64Url(trimmed.slice(PREFIX.length))
  let parsed: unknown
  try {
    parsed = JSON.parse(b64decode(b64))
  } catch {
    throw new Error('Invalid level code: not valid base64/JSON')
  }
  const obj = parsed as LevelCode
  if (!obj || obj.v !== 1 || !obj.level) throw new Error('Invalid level code: unsupported version')
  const errors = validateLevel(obj.level)
  if (errors.length > 0) throw new Error(`Invalid level code: ${errors.join('; ')}`)
  return obj.level
}
