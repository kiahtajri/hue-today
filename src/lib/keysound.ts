/**
 * An original mechanical-keyboard tap, made from scratch: no recordings, no downloads.
 * Two layers are mixed, and TUNING is the place to adjust them:
 *   tick  - crisp and crystalline, in the spirit of a light tactile purple switch
 *   thock - deep and soft, in the spirit of a heavy linear black switch with PBT keycaps
 */
import { seeded } from './random'

export const TUNING = { tick: 0.5, thock: 0.5, volume: 0.5 }
export type Stroke = 'down' | 'up'

/** [frequency Hz, loudness, decay in seconds] */
type Mode = [number, number, number]
const THOCK: Record<Stroke, Mode[]> = {
  down: [[168, 0.75, 0.034], [262, 0.95, 0.027], [418, 0.6, 0.02], [690, 0.32, 0.013], [1180, 0.16, 0.008]],
  up: [[235, 0.4, 0.02], [390, 0.5, 0.016], [640, 0.34, 0.011], [1260, 0.16, 0.007]],
}
const TICK: Record<Stroke, Mode[]> = {
  down: [[1840, 0.34, 0.009], [2760, 0.42, 0.0075], [4120, 0.3, 0.005], [6050, 0.14, 0.0032]],
  up: [[2180, 0.3, 0.0075], [3340, 0.34, 0.0055], [4980, 0.18, 0.0035]],
}

/** Render one stroke. Each seed is a slightly different key, so repeats never sound robotic. */
export function renderStroke(stroke: Stroke, seed: number, rate: number): Float32Array<ArrayBuffer> {
  const r = seeded(seed * 131 + (stroke === 'down' ? 7 : 53))
  const n = Math.round(rate * (stroke === 'down' ? 0.16 : 0.1))
  const out = new Float32Array(n)
  const pitch = 1 + (r() - 0.5) * 0.07
  const ring = (modes: Mode[], level: number, delay: number) => {
    for (const [hz, amp, decay] of modes) {
      const w = 2 * Math.PI * hz * pitch * (1 + (r() - 0.5) * 0.03)
      const phase = r() * 0.5
      const a = amp * level * (0.88 + r() * 0.24)
      for (let i = Math.ceil(delay * rate); i < n; i++) {
        const t = i / rate - delay
        out[i] += a * Math.sin(w * t + phase) * Math.exp(-t / decay) * Math.min(1, t / 0.0006)
      }
    }
  }
  const puff = (cutoff: number, level: number, decay: number, delay: number) => {
    const k = 1 - Math.exp((-2 * Math.PI * cutoff) / rate)
    let low = 0
    for (let i = Math.ceil(delay * rate); i < n; i++) {
      const t = i / rate - delay
      low += k * (r() * 2 - 1 - low)
      out[i] += level * low * Math.exp(-t / decay) * Math.min(1, t / 0.0008)
    }
  }
  // The tactile bump comes a few milliseconds before the key lands.
  const land = stroke === 'down' ? 0.006 + r() * 0.003 : 0.001
  ring(TICK[stroke], TUNING.tick, 0)
  puff(5200, 0.5 * TUNING.tick, 0.003, 0)
  ring(THOCK[stroke], TUNING.thock, land)
  puff(900, (stroke === 'down' ? 2.2 : 1.1) * TUNING.thock, 0.011, land)

  const peak = out.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-6)
  const gain = (stroke === 'down' ? 0.9 : 0.42) / peak
  const fade = Math.round(rate * 0.012)
  for (let i = 0; i < n; i++) out[i] *= gain * Math.min(1, (n - 1 - i) / fade)
  return out
}
