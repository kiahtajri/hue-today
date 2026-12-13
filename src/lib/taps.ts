/** Plays the key sound whenever the app is tapped, clicked, or pressed from the keyboard. */
import { getState } from '../state/store'
import { renderStroke, TUNING, type Stroke } from './keysound'

const KEYS = 6
let ctx: AudioContext | undefined
let out: GainNode
let bank: Record<Stroke, AudioBuffer[]>
let last = -1

function wake(): AudioContext | undefined {
  if (ctx) return ctx
  if (typeof AudioContext === 'undefined') return undefined
  // "ambient" mixes with music and respects the iPhone silent switch.
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession
  if (session) session.type = 'ambient'
  const c = new AudioContext({ latencyHint: 'interactive' })
  const make = (s: Stroke) => Array.from({ length: KEYS }, (_, i) => {
    const data = renderStroke(s, i + 1, c.sampleRate)
    const b = c.createBuffer(1, data.length, c.sampleRate)
    b.copyToChannel(data, 0)
    return b
  })
  bank = { down: make('down'), up: make('up') }
  out = c.createGain()
  out.gain.value = TUNING.volume
  out.connect(c.destination)
  ctx = c
  return c
}

function pickKey(): number {
  let k = Math.floor(Math.random() * (KEYS - 1))
  if (k >= last && last >= 0) k++
  return (last = k % KEYS)
}

async function play(strokes: [Stroke, number][], level: number, key = pickKey()) {
  if (!getState().prefs.sound) return
  try {
    const c = wake()
    if (!c) return
    if (c.state !== 'running') {
      const asked = performance.now()
      await c.resume()
      // Too late to belong to this tap (the phone was busy): stay quiet rather than surprise.
      if (performance.now() - asked > 400) return
    }
    for (const [stroke, delay] of strokes) {
      const src = c.createBufferSource()
      const g = c.createGain()
      src.buffer = bank[stroke][key]
      g.gain.value = level
      src.connect(g).connect(out)
      src.onended = () => g.disconnect()
      src.start(c.currentTime + delay)
    }
  } catch { /* sound is a nicety: never let it get in the way */ }
}

export const playTap = (level = 1) => play([['down', 0], ['up', 0.085]], level)

/** A soft two-note shimmer for a freshly painted palette. Follows the same sound setting as taps. */
export async function playChime() {
  if (!getState().prefs.sound) return
  try {
    // Only joins sound a tap has already woken, so a palette painted by itself stays silent.
    const c = ctx
    if (!c || c.state !== 'running') return
    const at = c.currentTime + 0.01
    ;[[1046.5, 0, 0.16], [1568, 0.09, 0.12], [2093, 0.18, 0.05]].forEach(([hz, delay, level]) => {
      const o = c.createOscillator()
      const g = c.createGain()
      o.type = 'sine'
      o.frequency.value = hz
      g.gain.setValueAtTime(0, at + delay)
      g.gain.linearRampToValueAtTime(level, at + delay + 0.012)
      g.gain.exponentialRampToValueAtTime(0.0001, at + delay + 0.7)
      o.connect(g).connect(out)
      o.onended = () => g.disconnect()
      o.start(at + delay)
      o.stop(at + delay + 0.75)
    })
  } catch { /* sound is a nicety */ }
}

export function startTaps() {
  const CONTROL = 'a, button, input, select, summary, label, [role=radio], [role=switch]'
  const levelFor = (t: EventTarget | null) => (t instanceof Element && t.closest(CONTROL) ? 1 : 0.5)
  const opts = { capture: true, passive: true }
  let at = { x: 0, y: 0, t: -1e9 }
  let held = 0

  addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return
    at = { x: e.clientX, y: e.clientY, t: performance.now() }
    // A mouse gets a press and a release. A finger may be about to scroll, so it waits for the lift.
    if (e.pointerType === 'mouse') { held = pickKey(); play([['down', 0]], levelFor(e.target), held) }
  }, opts)
  addEventListener('pointerup', (e) => {
    if (!e.isPrimary || e.button !== 0) return
    at.t = performance.now()
    if (e.pointerType === 'mouse') play([['up', 0]], levelFor(e.target), held)
    else if (Math.hypot(e.clientX - at.x, e.clientY - at.y) < 12) playTap(levelFor(e.target))
  }, opts)
  // Keyboard and assistive-technology presses arrive as a click with no pointer before it.
  addEventListener('click', (e) => {
    if (e.isTrusted && e.detail === 0 && performance.now() - at.t > 500) playTap()
  }, opts)
  document.addEventListener('visibilitychange', () => { if (document.hidden) ctx?.suspend().catch(() => {}) })
}
