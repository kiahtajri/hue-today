import { hueGap, labDistance, hexToLab } from '../lib/colour'
import type { Activity, Colour, Family, Mood, Slot } from '../types'

export type Look = Partial<Record<Slot, Colour>>
export type Strategy = 'complementary' | 'split' | 'analogous' | 'neutral-accent' | 'tonal' | 'triadic' | 'neutrals'

const labCache = new Map<string, ReturnType<typeof hexToLab>>()
const lab = (hex: string) => {
  let v = labCache.get(hex)
  if (!v) labCache.set(hex, (v = hexToLab(hex)))
  return v
}
export const colourDistance = (a: Colour, b: Colour) => labDistance(lab(a.hex), lab(b.hex))

/** Below this, two colours read as "the same" in an outfit, whatever their hex says. */
export const SAME = 0.055

/** Colours a person would actually describe as different from each other. */
export function distinctColours(colours: Colour[]): Colour[] {
  const out: Colour[] = []
  for (const c of colours) if (!out.some((o) => colourDistance(o, c) < SAME)) out.push(c)
  return out
}

/** Family pairs that stylists reach for again and again. */
const LOVED: [Family, Family, number][] = [
  ['pink', 'sage', 8], ['pink', 'burgundy', 7], ['pink', 'grey', 5], ['pink', 'brown', 6], ['pink', 'navy', 5], ['pink', 'denim', 6],
  ['yellow', 'denim', 8], ['yellow', 'blue', 6], ['yellow', 'grey', 4], ['yellow', 'navy', 6], ['yellow', 'brown', 4],
  ['blue', 'brown', 8], ['blue', 'beige', 5], ['blue', 'cream', 5], ['blue', 'white', 5], ['blue', 'burgundy', 5],
  ['navy', 'cream', 6], ['navy', 'brown', 6], ['navy', 'orange', 5], ['navy', 'burgundy', 4], ['navy', 'white', 5], ['navy', 'beige', 5],
  ['sage', 'cream', 6], ['sage', 'brown', 6], ['sage', 'orange', 5], ['sage', 'purple', 5], ['sage', 'white', 4], ['sage', 'navy', 4],
  ['green', 'cream', 5], ['green', 'brown', 5], ['green', 'beige', 5], ['green', 'pink', 6], ['green', 'navy', 4],
  ['purple', 'grey', 5], ['purple', 'cream', 5], ['purple', 'yellow', 5], ['purple', 'denim', 4], ['purple', 'navy', 4],
  ['orange', 'denim', 6], ['orange', 'cream', 5], ['orange', 'brown', 5], ['orange', 'teal', 5],
  ['burgundy', 'beige', 6], ['burgundy', 'cream', 6], ['burgundy', 'grey', 5], ['red', 'denim', 6], ['red', 'cream', 5], ['red', 'navy', 5],
  ['teal', 'beige', 5], ['teal', 'brown', 5], ['teal', 'cream', 5], ['black', 'beige', 4], ['black', 'white', 4], ['grey', 'white', 3],
  ['brown', 'cream', 5], ['denim', 'white', 5], ['denim', 'brown', 5], ['denim', 'cream', 5], ['beige', 'white', 3],
]
const TRICKY: [Family, Family, number][] = [
  ['red', 'green', 11], ['red', 'orange', 6], ['red', 'purple', 8], ['red', 'pink', 2], ['black', 'navy', 4], ['black', 'brown', 5],
  ['burgundy', 'orange', 5], ['purple', 'orange', 5], ['teal', 'purple', 4], ['navy', 'denim', 3], ['burgundy', 'green', 4],
  ['teal', 'red', 5], ['yellow', 'purple', 0], ['black', 'sage', 1], ['blue', 'denim', 3],
]
const pairKey = (a: Family, b: Family) => (a < b ? `${a}+${b}` : `${b}+${a}`)
const PAIRS = new Map<string, number>()
for (const [a, b, v] of LOVED) PAIRS.set(pairKey(a, b), v)
for (const [a, b, v] of TRICKY) PAIRS.set(pairKey(a, b), -v)

const isDark = (c: Colour) => c.lightness < 0.45
const isLight = (c: Colour) => c.lightness > 0.88

/** How happily two accent hues sit together, from their gap on the painter's wheel. */
function huePairScore(a: Colour, b: Colour): number {
  const gap = hueGap(a.hue, b.hue)
  // Soft or deep colours forgive an awkward gap; saturated ones don't.
  const loud = Math.min(1, (a.chroma + b.chroma) / 0.22)
  if (gap < 18) return 5
  if (gap < 50) return 9 // analogous
  if (gap < 95) return 1 - 7 * loud
  if (gap < 135) return 4 - 4 * loud // triadic
  if (gap < 163) return 8 - 2 * loud // split-complementary
  return 8 - 3 * loud // complementary
}

export function strategyOf(look: Look): Strategy {
  const all = Object.values(look)
  const accents = distinctColours(all.filter((c) => !c.neutral))
  if (accents.length === 0) return 'neutrals'
  if (accents.length === 1) return 'neutral-accent'
  let widest = 0
  for (const a of accents) for (const b of accents) widest = Math.max(widest, hueGap(a.hue, b.hue))
  if (widest < 22) return 'tonal'
  if (widest < 62) return 'analogous'
  if (widest >= 163) return 'complementary'
  if (widest >= 135) return 'split'
  return widest >= 95 ? 'triadic' : 'neutral-accent'
}

/** Score a full look. Roughly: 60+ is lovely, 40 is wearable, under 20 is a clash. */
export function scoreLook(look: Look, mood: Mood): number {
  const slots = Object.keys(look) as Slot[]
  const all = slots.map((s) => look[s]!)
  const distinct = distinctColours(all)
  const accents = all.filter((c) => !c.neutral)
  const distinctAccents = distinctColours(accents)
  let score = 40

  // Variety: two to four visibly different colours, never head-to-toe one shade.
  if (distinct.length === 1) score -= 45
  else if (distinct.length === 2) score += all.length === 3 ? 4 : 0
  else score += 7
  const families = new Set(all.map((c) => c.family)).size
  if (families === 1) score -= 30
  if (families === 2 && all.length === 4) score -= 5
  if (all.every(isDark)) score -= 35
  if (all.every(isLight)) score -= 35

  // Neutral / accent balance.
  const n = distinctAccents.length
  const ideal: Record<Mood, [number, number]> = { everyday: [0, 1], pastel: [1, 3], earthy: [1, 2], colourful: [1, 2], surprise: [1, 3] }
  const [lo, hi] = ideal[mood]
  if (n >= lo && n <= hi) score += 7
  else score -= 8 * (n < lo ? lo - n : n - hi)
  if (accents.length === all.length) score -= 6

  // Hue relationships between accents, and the curated pair list for everything.
  let hue = 0
  let pairs = 0
  for (let i = 0; i < distinctAccents.length; i++)
    for (let j = i + 1; j < distinctAccents.length; j++) { hue += huePairScore(distinctAccents[i], distinctAccents[j]); pairs++ }
  if (pairs) score += hue / pairs + (hue < 0 ? hue / 2 : 0)

  let loved = 0
  for (let i = 0; i < distinct.length; i++)
    for (let j = i + 1; j < distinct.length; j++) {
      const [a, b] = [distinct[i], distinct[j]]
      if (a.family === b.family) {
        // A clear light/dark step in one family is tonal dressing; a near-miss just looks off.
        loved += Math.abs(a.lightness - b.lightness) > 0.14 ? 2.5 : -2.5
      } else loved += PAIRS.get(pairKey(a.family, b.family)) ?? 0
    }
  score += Math.max(-24, Math.min(16, loved * 0.8))

  // Undertones: mixing is fine through neutrals, but loud warm + loud cool fight.
  const warm = accents.filter((c) => c.undertone === 'warm')
  const cool = accents.filter((c) => c.undertone === 'cool')
  if (accents.length > 1) {
    if (!warm.length || !cool.length) score += 4
    else score -= 18 * Math.min(Math.max(...warm.map((c) => c.chroma)), Math.max(...cool.map((c) => c.chroma)))
  }

  // Saturation: one hero at a time.
  const loud = distinctColours(all.filter((c) => c.chroma > 0.1)).length
  if (loud > 1) score -= (mood === 'colourful' ? 4 : 8) * (loud - 1)
  const washed = accents.filter((c) => c.lightness > 0.82)
  const bold = accents.filter((c) => c.chroma > 0.12)
  if (washed.length && bold.length) score -= 4

  // Lightness: some contrast overall, and top/bottom either clearly differ or clearly match.
  const L = all.map((c) => c.lightness)
  const range = Math.max(...L) - Math.min(...L)
  score += range < 0.1 ? -10 : range < 0.2 ? 0 : range < 0.62 ? 6 : 2
  if (look.top && look.bottom) {
    const d = colourDistance(look.top, look.bottom)
    if (d < SAME) score += mood === 'everyday' || mood === 'earthy' ? -4 : -9
    else if (d < 0.09) score -= 7
    else if (d > 0.14) score += 3
  }
  if (look.head && look.top && colourDistance(look.head, look.top) < SAME) score -= 3

  // Shoes keep things grounded unless the mood is playful.
  if (look.shoes) {
    if (look.shoes.neutral) score += 5
    else score += mood === 'colourful' ? -1 : mood === 'surprise' || mood === 'pastel' ? -4 : -12
    // A shoe echoing another piece pulls an outfit together.
    if (slots.some((s) => s !== 'shoes' && colourDistance(look[s]!, look.shoes!) < SAME)) score += 2
  }
  if (look.shoes?.family === 'denim') score -= 8
  // Pastel outfits stay airy: at most a touch of something deep.
  if (mood === 'pastel') score -= 5 * all.filter((c) => c.neutral && c.lightness < 0.58).length
  if (look.bottom && !look.bottom.neutral && look.bottom.chroma > 0.13) score -= 3

  // The mood should be visible in the outfit.
  if (mood === 'surprise') {
    const groups = new Set(all.map((c) => (c.neutral ? 'n' : c.moods[0])))
    score += groups.size >= 3 ? 5 : groups.size === 2 ? 2 : -4
  } else {
    const inMood = mood === 'everyday'
      ? all.filter((c) => c.neutral).length
      : all.filter((c) => c.moods.includes(mood) && (mood === 'earthy' || !c.neutral)).length
    score += inMood >= 2 ? 6 : inMood === 1 ? 1 : -14
  }
  return score
}

/** A matching set: close in colour and the same kind of colour, so grey never "matches" a pale blue. */
export const isSet = (a: Colour, b: Colour) => a.id === b.id || (a.family === b.family && colourDistance(a, b) < SAME)

const DARK_BASICS: Family[] = ['black', 'grey', 'navy']
const CLEAN_SHOES: Family[] = ['white', 'cream', 'grey']

/** What changes when the outfit is for moving in. */
export function sportBonus(look: Look, mood: Mood, activity: Activity = 'general'): number {
  const { head, top, bottom, shoes } = look
  let n = 0
  if (top && bottom) {
    const set = isSet(top, bottom)
    const dark = (c: Colour) => isDark(c) && (c.neutral || DARK_BASICS.includes(c.family))
    if (dark(top) && dark(bottom)) n -= 16 // the everyday black-on-black gym kit
    else if (set) {
      // Matching sets are a joy in activewear, as long as something else contrasts.
      n += 10
      if ([head, shoes].some((c) => c && colourDistance(c, top) > 0.12)) n += 4
    }
    if (bottom.neutral && !top.neutral) n += 5
    if (!bottom.neutral && bottom.chroma < 0.08 && top.neutral) n += 4
    if (bottom.lightness > 0.9) n -= 5
    // Mid browns are lovely on tops, but few people own them as leggings or joggers.
    if (bottom.family === 'brown' && bottom.lightness > 0.46) n -= 7
    else if (['black', 'grey', 'navy', 'brown'].includes(bottom.family) || bottom.id === 'dark-plum' || bottom.id === 'taupe') n += 2
  }
  if (head && top && bottom) {
    if (head.neutral) n += 1
    if ([top, bottom].some((c) => colourDistance(c, head) < SAME)) n += 4
  }
  if (shoes) {
    const trail = activity === 'hiking' || activity === 'outdoor'
    if (trail ? shoes.family === 'brown' || shoes.family === 'beige' || shoes.family === 'grey' : CLEAN_SHOES.includes(shoes.family)) n += 5
    else if (shoes.family === 'brown' && mood !== 'earthy') n -= 7
  }
  if (activity === 'hiking' || activity === 'outdoor') n += 1.5 * [top, bottom].filter((c) => c && ['sage', 'green', 'brown', 'beige'].includes(c.family)).length
  if (activity === 'yoga' || activity === 'pilates') n -= 2 * [top, bottom].filter((c) => c && c.chroma > 0.13).length
  return n
}
