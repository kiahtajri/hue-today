/** Small, dependency-free colour maths. */
export interface Lab { L: number; a: number; b: number }

export const isHex = (s: unknown): s is string => typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s)

export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

const linear = (v: number) => {
  const c = v / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map(linear)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** OKLab: distances here match how different two colours look to people. */
export function hexToLab(hex: string): Lab {
  const [r, g, b] = hexToRgb(hex).map(linear)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
  }
}

export const labDistance = (p: Lab, q: Lab) => Math.hypot(p.L - q.L, p.a - q.a, p.b - q.b)

export function hslOf(hex: string): { h: number; s: number; l: number } {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const d = max - min
  const l = (max + min) / 2
  if (!d) return { h: 0, s: 0, l }
  const s = d / (1 - Math.abs(2 * l - 1))
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return { h: h * 60, s, l }
}

/** RGB hue → the painter's red-yellow-blue wheel, where red really opposes green. */
const WHEEL: [number, number][] = [[0, 0], [30, 60], [60, 120], [120, 180], [180, 220], [240, 240], [275, 285], [300, 300], [360, 360]]
export function painterHue(h: number): number {
  for (let i = 1; i < WHEEL.length; i++) {
    const [x0, y0] = WHEEL[i - 1]
    const [x1, y1] = WHEEL[i]
    if (h <= x1) return y0 + ((h - x0) / (x1 - x0)) * (y1 - y0)
  }
  return h
}

export const hueGap = (a: number, b: number) => {
  const d = Math.abs(a - b) % 360
  return d > 180 ? 360 - d : d
}

/** Blend two hex colours; used only for paint shading, never for the swatch itself. */
export function mix(a: string, b: string, t: number): string {
  const p = hexToRgb(a)
  const q = hexToRgb(b)
  return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join('')
}
