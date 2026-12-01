/**
 * The little paint studio. Everything here is plain geometry: seeded, wobbly SVG path
 * strings that React can render and <canvas> can draw with Path2D.
 */
import { luminance, mix } from '../lib/colour'
import { seeded, type Rng } from '../lib/random'

export type Pt = [number, number]
const f = (n: number) => Math.round(n * 10) / 10

/** A smooth closed curve through points (Catmull-Rom). */
export function smooth(pts: Pt[], closed = true): string {
  const n = pts.length
  const at = (i: number) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))])
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`
  }
  return d + (closed ? 'Z' : '')
}

/** Flatten an absolute M/L/Q/C/Z path to points. */
function flatten(d: string): { pts: Pt[]; closed: boolean }[] {
  const out: { pts: Pt[]; closed: boolean }[] = []
  let cur: Pt = [0, 0]
  let run: Pt[] = []
  for (const m of d.matchAll(/([MLQCZ])([^MLQCZ]*)/g)) {
    const v = (m[2].match(/-?\d*\.?\d+/g) ?? []).map(Number)
    if (m[1] === 'M') { run = [[v[0], v[1]]]; out.push({ pts: run, closed: false }); cur = [v[0], v[1]]; continue }
    const ctrl: Pt[][] = []
    if (m[1] === 'Z') { ctrl.push([run[0]]); out[out.length - 1].closed = true }
    const step = { L: 2, Q: 4, C: 6, Z: 99 }[m[1] as 'L']!
    for (let i = 0; i + step <= v.length; i += step) ctrl.push(Array.from({ length: step / 2 }, (_, k): Pt => [v[i + k * 2], v[i + k * 2 + 1]]))
    for (const c of ctrl) {
      const all = [cur, ...c]
      const len = all.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - all[i][0], p[1] - all[i][1]), 0)
      const n = Math.max(2, Math.round(len / 4))
      for (let i = 1; i <= n; i++) {
        let level = all
        while (level.length > 1) level = level.slice(1).map((p, k): Pt => [level[k][0] + (p[0] - level[k][0]) * (i / n), level[k][1] + (p[1] - level[k][1]) * (i / n)])
        run.push(level[0])
      }
      cur = all[all.length - 1]
    }
  }
  return out
}

/** Give a clean outline the unsteadiness of a loaded brush. */
const wobbleCache = new Map<string, string>()
export function wobble(d: string, seed = 1, amount = 1.1): string {
  const key = `${seed}|${amount}|${d}`
  const hit = wobbleCache.get(key)
  if (hit) return hit
  const r = seeded(seed)
  const ph = Array.from({ length: 6 }, () => r() * 6.28)
  const noise = (x: number, y: number, k: number) => Math.sin(x * 0.11 + y * 0.07 + ph[k]) * 0.6 + Math.sin(x * 0.29 - y * 0.23 + ph[k + 1]) * 0.35 + Math.sin(x * 0.61 + y * 0.53 + ph[k + 2]) * 0.2
  const out = flatten(d).map(({ pts, closed }) => {
    const p = pts.map(([x, y]): Pt => [x + noise(x, y, 0) * amount, y + noise(y, x, 3) * amount])
    return 'M' + p.map(([x, y]) => `${f(x)} ${f(y)}`).join('L') + (closed ? 'Z' : '')
  }).join('')
  wobbleCache.set(key, out)
  return out
}

export interface Layer { d: string; fill?: string; stroke?: string; width?: number; opacity?: number; clip?: boolean }
export interface Painting { outline: string; layers: Layer[] }

export const isDeep = (hex: string) => luminance(hex) < 0.08
export const lighter = (hex: string, t: number) => mix(hex, '#FFF8EA', t)
export const darker = (hex: string, t: number) => mix(hex, '#33221F', t)

/** A tapering ribbon: one hair-mark of a brush. */
function bristle(x0: number, x1: number, y: number, bow: number, w: number, r: Rng): string {
  const mid = (x0 + x1) / 2
  const j = () => (r() - 0.5) * 1.4
  return `M${f(x0)} ${f(y + j())}Q${f(mid)} ${f(y - bow + j())} ${f(x1)} ${f(y + j())}Q${f(mid)} ${f(y - bow + w + j())} ${f(x0)} ${f(y + w * 0.4)}Z`
}

/**
 * A gouache swatch in a 100×100 box: stacked strokes, rounded on the left where the
 * brush lands and ragged on the right where it lifts. The middle is left untouched,
 * flat and exact, so the colour can be trusted.
 */
export const SWATCHES = 8
const swatchCache = new Map<number, { outline: string; light: string[]; dark: string[]; dry: string[] }>()
function swatchShape(variant: number) {
  const hit = swatchCache.get(variant)
  if (hit) return hit
  const r = seeded(variant * 97 + 11)
  const rows = 4 + (variant % 2)
  const top = 9
  const h = 82 / rows
  const left: Pt[] = []
  const right: Pt[] = []
  for (let i = 0; i < rows; i++) {
    const y = top + i * h
    const l = 7 + r() * 5
    const e = 89 + r() * 6
    const slope = (r() - 0.5) * 3
    left.push([l + 3.5, y + 1], [l, y + h * 0.35], [l + 0.4, y + h * 0.7])
    // the lift-off: a few uneven teeth per stroke
    right.push([e - 3 - r() * 3, y + h * 0.04 + slope], [e + 1, y + h * 0.26 + slope], [e - 2 - r() * 3, y + h * 0.45], [e + r() * 2.5, y + h * 0.68], [e - 1.5, y + h * 0.9])
  }
  const topEdge: Pt[] = [[30, 6 + r() * 2], [55, 5 + r() * 3], [75, 7 + r() * 2]]
  const bottomEdge: Pt[] = [[76, 92 + r() * 3], [52, 92 + r() * 3], [28, 93 + r() * 2]]
  const outline = smooth([...topEdge, ...right, ...bottomEdge, ...left.reverse()])
  const light: string[] = []
  const dark: string[] = []
  const dry: string[] = []
  for (let i = 0; i < rows; i++) {
    const y = top + i * h
    // Pools of pigment along each stroke's lower edge, kept to the left and right thirds.
    if (i < rows - 1) {
      dark.push(bristle(8, 30 + r() * 4, y + h * 0.93, 0.8, 2.2, r), bristle(70 - r() * 4, 92, y + h * 0.93, 0.8, 2, r))
    }
    for (let k = 0; k < 2; k++) light.push(bristle(11 + r() * 5, 24 + r() * 8, y + h * (0.25 + k * 0.25), 0.5, 1.3, r))
    for (let k = 0; k < 3; k++) dry.push(bristle(78 + r() * 6, 95, y + h * (0.16 + k * 0.28), 0.4, 1, r))
  }
  dark.push(bristle(20, 84, 89, -1, 2.8, r))
  light.push(bristle(20, 78, 10.5, 1, 2, r))
  const shape = { outline, light, dark, dry }
  swatchCache.set(variant, shape)
  return shape
}

export function swatch(hex: string, variant: number): Painting {
  const s = swatchShape(variant % SWATCHES)
  const deep = isDeep(hex)
  return {
    outline: s.outline,
    layers: [
      { d: s.outline, fill: hex },
      { d: s.dark.join(''), fill: deep ? lighter(hex, 0.3) : darker(hex, 0.45), opacity: deep ? 0.28 : 0.22, clip: true },
      { d: s.light.join(''), fill: lighter(hex, 0.7), opacity: deep ? 0.16 : 0.34, clip: true },
      { d: s.dry.join(''), fill: lighter(hex, 0.85), opacity: deep ? 0.2 : 0.4, clip: true },
    ],
  }
}

/** Soft organic blob for decoration and the loading animation. */
export function blob(seed: number, points = 9, jitter = 0.16): string {
  const r = seeded(seed)
  return smooth(Array.from({ length: points }, (_, i): Pt => {
    const a = (i / points) * Math.PI * 2
    const rad = 42 * (1 - jitter / 2 + (r() - 0.5) * jitter * 2)
    return [50 + Math.cos(a) * rad, 50 + Math.sin(a) * rad]
  }))
}

export const SPARKLE = 'M50 4C53 34 64 46 96 50C64 54 54 66 50 96C46 66 36 54 4 50C36 46 47 34 50 4Z'

/** Dry-brush marks that follow a garment, in its 200×200 box. */
export function brushwork(seed: number, count: number, angle = 0): string {
  const r = seeded(seed)
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  let d = ''
  for (let i = 0; i < count; i++) {
    const cx = 30 + r() * 140
    const cy = 25 + r() * 150
    const len = 22 + r() * 34
    for (let k = 0; k < 4; k++) {
      const off = (k - 1.5) * 3 + r()
      const l = len * (0.6 + r() * 0.4)
      const p = (t: number, o: number) => `${f(cx + t * c - (off + o) * s)} ${f(cy + t * s + (off + o) * c)}`
      d += `M${p(-l / 2, 0)}Q${p(0, -2)} ${p(l / 2, r())}Q${p(0, 1)} ${p(-l / 2, 0.8)}Z`
    }
  }
  return d
}
