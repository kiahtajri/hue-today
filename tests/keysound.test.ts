import { describe, expect, it } from 'vitest'
import { renderStroke } from '../src/lib/keysound'
import { sanitize } from '../src/state/schema'

const RATE = 48000
const energy = (x: Float32Array, hz: number) => { let a = 0, b = 0; x.forEach((v, i) => { a += v * Math.cos(2 * Math.PI * hz * i / RATE); b += v * Math.sin(2 * Math.PI * hz * i / RATE) }); return Math.hypot(a, b) }
const band = (x: Float32Array, lo: number, hi: number) => { let s = 0; for (let f = lo; f < hi; f += 20) s += energy(x, f) ** 2; return s }

describe('tap sound', () => {
  it('never clips or pops, and is short', () => {
    for (const s of ['down', 'up'] as const) for (let k = 1; k <= 6; k++) for (const rate of [44100, 48000]) {
      const x = renderStroke(s, k, rate)
      expect(x.every((v) => Number.isFinite(v) && Math.abs(v) <= 0.91)).toBe(true)
      expect(Math.abs(x[0])).toBeLessThan(0.02); expect(Math.abs(x[x.length - 1])).toBeLessThan(1e-3); expect(x.length / rate).toBeLessThan(0.2)
    }
  })
  it('has both a deep thock and a crisp tick, with the tick first', () => {
    const x = renderStroke('down', 1, RATE)
    expect(band(x, 120, 800)).toBeGreaterThan(band(x, 1700, 6500)); expect(band(x, 1700, 6500)).toBeGreaterThan(band(x, 120, 800) * 0.01)
    const start = x.slice(0, 260); expect(band(start, 1700, 6500)).toBeGreaterThan(band(start, 120, 800))
  })
  it('releases more quietly than it presses, and varies by key', () => {
    const peak = (x: Float32Array) => Math.max(...x.map(Math.abs))
    expect(peak(renderStroke('up', 1, RATE))).toBeLessThan(peak(renderStroke('down', 1, RATE)))
    expect(renderStroke('down', 1, RATE)).not.toEqual(renderStroke('down', 2, RATE)); expect(renderStroke('down', 1, RATE)).toEqual(renderStroke('down', 1, RATE))
  })
  it('is on for existing users, and an off choice is kept', () => {
    expect(sanitize({ version: 1, prefs: { theme: 'dark' } }).prefs).toMatchObject({ sound: true, theme: 'dark' })
    expect(sanitize({ version: 1, prefs: { sound: false } }).prefs.sound).toBe(false)
  })
})
