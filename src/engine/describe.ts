import { FALLBACK_NAMES, PALETTE_NAMES } from '../data/names'
import { SPORT_FALLBACK, SPORT_NAMES, SPORT_RECIPES } from '../data/sport'
import { hueGap } from '../lib/colour'
import { weightedPick, type Rng } from '../lib/random'
import { SLOTS, type Colour, type Line, type Mood } from '../types'
import { distinctColours, isSet, strategyOf, type Look } from './harmony'

export function nameLook(look: Look, mood: Mood, recentNames: string[], rng: Rng, line: Line = 'everyday'): string {
  if (line === 'sport') {
    const slots = SLOTS.filter((s) => look[s])
    const match = SPORT_RECIPES.find((r) => slots.every((s) => r.colours[s] === look[s]!.id))
    if (match && !recentNames.includes(match.name)) return match.name
  }
  const names = line === 'sport' ? SPORT_NAMES : PALETTE_NAMES
  const fallback = line === 'sport' ? SPORT_FALLBACK : FALLBACK_NAMES
  const all = Object.values(look)
  const has = new Set(all.map((c) => c.family))
  const accents = new Set(all.filter((c) => !c.neutral).map((c) => c.family))
  const fits = names.filter((p) => (!p.moods || p.moods.includes(mood)) && p.needs.every((g) => g.some((f) => has.has(f))))
  const fresh = fits.filter((p) => !recentNames.includes(p.name))
  const score = (p: (typeof names)[number]) =>
    p.needs.filter((g) => g.some((f) => accents.has(f))).length * 3 + p.needs.length * 0.5 + (p.moods ? 1 : 0)
  if (fresh.length) {
    // Accent colours should drive the name; neutrals only break ties.
    const best = Math.max(...fresh.map(score))
    return weightedPick(fresh.filter((p) => score(p) >= best - 1), score, rng).name
  }
  const spare = fallback[mood].filter((n) => !recentNames.includes(n))
  if (spare.length) return weightedPick(spare, () => 1, rng)
  return fits.length ? weightedPick(fits, score, rng).name : fallback[mood][0]
}

const list = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`)
const lower = (c: Colour) => c.name.charAt(0).toLowerCase() + c.name.slice(1)
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const unique = (xs: string[]) => [...new Set(xs)]

/** The two accents furthest apart on the wheel lead, since they are what the explanation is about. */
export function widestPairFirst(accents: Colour[]): Colour[] {
  let pair = accents.slice(0, 2)
  for (const a of accents) for (const b of accents.slice(accents.indexOf(a) + 1)) if (hueGap(a.hue, b.hue) > hueGap(pair[0].hue, pair[1].hue)) pair = [a, b]
  return [...pair, ...accents.filter((c) => !pair.includes(c))]
}

/** Explain, from what is actually in the outfit, why it works. */
export function explainLook(look: Look, line: Line = 'everyday', socks = false): string {
  const slots = SLOTS.filter((s) => look[s])
  const body = slots.filter((s) => s !== 'shoes').map((s) => look[s]!)
  const accents = widestPairFirst(distinctColours(slots.map((s) => look[s]!).filter((c) => !c.neutral)))
  const neutrals = distinctColours(body.filter((c) => c.neutral))
  const nNames = list(unique(neutrals.map(lower)))
  const [a, b, c] = accents.map(lower)
  const plural = neutrals.length !== 1
  // In sportswear the calm bottoms get their own sentence, so don't introduce them twice.
  const calmBottom = line === 'sport' && !!look.bottom?.neutral && !!look.top && !look.top.neutral
  const quiet = neutrals.length && !(calmBottom && neutrals.length === 1)
    ? ` ${cap(nNames)} ${plural ? 'give' : 'gives'} ${accents.length > 1 ? 'them' : 'it'} room to breathe.`
    : ''
  let first: string
  switch (strategyOf(look)) {
    case 'complementary':
      first = `${cap(a)} and ${b} sit on opposite sides of the colour wheel, so each makes the other glow.${c ? ` A little ${c} softens the pair.` : ''}${quiet}`
      break
    case 'split':
      first = `${cap(a)} and ${b} are almost opposites: a lively contrast without the clash.${c ? ` ${cap(c)} bridges the two.` : ''}${quiet}`
      break
    case 'analogous':
      first = `${cap(list(accents.map(lower)))} are neighbours on the colour wheel, so they melt gently into each other.${quiet}`
      break
    case 'tonal':
      first = `${cap(list(accents.map(lower)))} are shades of the same idea, layered for an easy tonal look.${quiet}`
      break
    case 'triadic':
      first = `${cap(list(accents.map(lower)))} are spaced apart on the colour wheel for a playful, balanced mix.${quiet}`
      break
    case 'neutrals': {
      const sorted = [...neutrals].sort((x, y) => y.lightness - x.lightness)
      const [light, dark] = [sorted[0], sorted[sorted.length - 1]]
      first = sorted.length > 1
        ? `${cap(lower(light))} ${light.lightness > 0.78 ? 'keeps things light' : 'sets an easy tone'} while ${lower(dark)} adds a little depth: quiet colours that never argue.`
        : `${cap(nNames)} makes a calm, simple base.`
      break
    }
    default:
      first = accents.length > 1
        ? `${cap(list(accents.map(lower)))} share the spotlight.${quiet || ' Their softness keeps it friendly.'}`
        : neutrals.length
          ? `${cap(a)} adds ${accents[0].chroma > 0.09 ? 'a confident pop of colour' : 'a soft accent'}, while ${nNames} ${plural ? 'create' : 'creates'} a calm balance.`
          : `${cap(a)} takes the lead, all by itself.`
  }
  const shoes = look.shoes
  if (line === 'sport' && look.top && look.bottom) {
    if (isSet(look.top, look.bottom)) first += ' Matching top and bottom make it feel like a set.'
    else if (calmBottom && !(accents.length === 1 && neutrals.length === 1)) first += ` The ${lower(look.bottom)} bottoms stay calm so the top can bring the energy.`
  }
  if (!shoes) return first
  if (socks) return `${first} ${cap(lower(shoes))} grip socks finish it softly.`
  const echo = body.some((x) => x.id === shoes.id)
  const end = echo ? `The ${lower(shoes)} shoes echo it all and tie things together.`
    : shoes.neutral ? `${shoes.lightness > 0.85 ? `${cap(lower(shoes))} shoes keep it feather-light` : `${cap(lower(shoes))} shoes keep the outfit grounded`}.`
      : `${cap(lower(shoes))} shoes finish it with a wink.`
  return `${first} ${end}`
}

