/** Draws the shareable palette card on a canvas, entirely on this device. */
import { GARMENT_LABEL } from '../data/moods'
import { longDate } from '../lib/dates'
import { SLOTS, SLOT_LABEL, type Outfit } from '../types'
import { seeded } from '../lib/random'
import { garment } from './garments'
import { blob, SPARKLE, swatch, type Painting } from './paint'

function paint(c: CanvasRenderingContext2D, p: Painting, x: number, y: number, size: number, box: number) {
  c.save()
  c.translate(x, y)
  c.scale(size / box, size / box)
  const outline = new Path2D(p.outline)
  for (const l of p.layers) {
    c.save()
    if (l.clip) c.clip(outline)
    c.globalAlpha = l.opacity ?? 1
    const path = new Path2D(l.d)
    if (l.fill) { c.fillStyle = l.fill; c.fill(path) }
    if (l.stroke) { c.strokeStyle = l.stroke; c.lineWidth = l.width ?? 1; c.lineCap = c.lineJoin = 'round'; c.stroke(path) }
    c.restore()
  }
  c.restore()
}

function deco(c: CanvasRenderingContext2D, d: string, fill: string, x: number, y: number, w: number, alpha = 1) {
  c.save()
  c.translate(x, y); c.scale(w / 100, w / 100)
  c.globalAlpha = alpha; c.fillStyle = fill; c.fill(new Path2D(d))
  c.restore()
}

/** Shrink text until it fits. */
function fitText(c: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, font: (px: number) => string, px: number) {
  do c.font = font(px--)
  while (c.measureText(text).width > max && px > 14)
  c.fillText(text, x, y)
}

export async function renderCard(outfit: Outfit, dateKey: string, showHex: boolean): Promise<Blob> {
  const serif = (w: number, i = '') => (px: number) => `${i} ${w} ${px}px "Fraunces"`
  const sans = (w: number) => (px: number) => `${w} ${px}px "Nunito"`
  await Promise.all([serif(500, 'italic')(80), serif(600)(60), sans(700)(30), sans(600)(30), '400 40px "Gaegu"'].map((x) => document.fonts.load(x.trim())))
  const W = 1080
  const H = 1350
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const c = canvas.getContext('2d')!
  c.fillStyle = '#FFF0CF'
  c.fillRect(0, 0, W, H)
  deco(c, blob(4), '#FF9DBA', -150, -170, 480, 0.6)
  deco(c, blob(9), '#A8D672', 800, 1010, 480, 0.6)
  deco(c, blob(17), '#8FCDF7', 850, -130, 380, 0.5)
  deco(c, blob(23), '#FFD34F', -140, 1080, 420, 0.6)

  // paper page with journal dots
  c.save()
  c.shadowColor = 'rgba(110,85,60,.18)'; c.shadowBlur = 50; c.shadowOffsetY = 18
  c.fillStyle = '#FDF9EF'
  c.beginPath(); c.roundRect(70, 70, W - 140, H - 140, 56); c.fill()
  c.restore()
  c.fillStyle = 'rgba(140,115,85,.16)'
  for (let y = 110; y < H - 100; y += 30) for (let x = 110; x < W - 100; x += 30) c.fillRect(x, y, 2, 2)
  const r = seeded(3)
  for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(120,95,70,${r() * 0.05})`; c.fillRect(70 + r() * (W - 140), 70 + r() * (H - 140), 2, 2) }

  c.textBaseline = 'alphabetic'
  c.fillStyle = '#5B4A3F'
  c.font = serif(500, 'italic')(64); c.fillText('hue today.', 124, 180)
  c.fillStyle = '#75624F'
  c.font = '400 36px "Gaegu"'; c.fillText('a little colour goes a long way.', 126, 224)
  c.textAlign = 'right'
  c.font = sans(600)(26); c.fillText(longDate(dateKey), W - 124, 170)
  c.textAlign = 'left'
  c.fillStyle = '#5B4A3F'
  fitText(c, outfit.name, 124, 338, W - 320, serif(600), 78)
  deco(c, SPARKLE, '#DDB45C', W - 200, 268, 70)
  deco(c, SPARKLE, '#E6C988', W - 140, 250, 30)

  const slots = SLOTS.filter((s) => outfit.pieces[s])
  const top = 386
  const step = (H - 70 - 40 - top) / slots.length
  const size = Math.min(step - 14, 205)
  slots.forEach((s, i) => {
    const p = outfit.pieces[s]!
    const y = top + i * step + (step - size) / 2
    paint(c, swatch(p.paint.hex, i + 1), 124, y, size, 100)
    const g = size * 0.94
    paint(c, garment(p.garment, p.paint.hex), W - 124 - g, y + size * 0.03, g, 200)
    const x = 124 + size + 44
    const max = W - 124 - g - x - 24
    c.fillStyle = '#75624F'
    c.font = sans(700)(25); c.fillText(`${SLOT_LABEL[s]} · ${GARMENT_LABEL[p.garment]}`, x, y + size * 0.4)
    c.fillStyle = '#4B3B32'
    fitText(c, p.paint.name, x, y + size * 0.4 + 56, max, serif(600), 46)
    if (showHex) { c.fillStyle = '#75624F'; c.font = sans(600)(24); c.fillText(p.paint.hex, x, y + size * 0.4 + 94) }
  })
  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('The image could not be created.'))), 'image/png'))
}
