import { COLOURS, toPaint } from '../data/colours'
import { activeSlotsFor, garmentsFor, type Build } from '../data/lines'
import { SPORT_RECIPES, SPORT_SKIP } from '../data/sport'
import { uid, weightedPick, type Rng } from '../lib/random'
import { SLOTS, SLOT_LABEL, type Activity, type Colour, type Footwear, type Garment, type Headwear, type Line, type Mood, type Outfit, type Pieces, type Slot, type Style } from '../types'
import { explainLook, nameLook } from './describe'
import { colourDistance, SAME, scoreLook, sportBonus, type Look } from './harmony'

export interface Context {
  mood: Mood
  style: Style
  headwear: Headwear
  line?: Line
  activity?: Activity
  modest?: boolean
  footwear?: Footwear
  wardrobeOnly: boolean
  /** Colours owned, per slot. Used as a gentle preference unless wardrobeOnly. */
  wardrobe: Record<Slot, Colour[]>
  frequent: Record<Slot, string[]>
  /** "I don't own this": excluded unless nothing else is left. */
  notOwned: Record<Slot, string[]>
  /** Recently swapped away: avoided where possible. */
  rejected: Record<Slot, string[]>
  /** Signatures worn or shown within the last 30 days, oldest first. */
  recent: string[]
  recentNames: string[]
  /** Family of the top and bottom in nearby outfits, to keep a week varied. */
  avoidFamilies?: string[]
  /** The outfit on screen. A refresh never paints exactly the same colours again. */
  avoid?: string
  rng?: Rng
}

export type Result<T> = { ok: true; value: T } | { ok: false; missing: Slot[]; message: string }

export const buildOf = (c: Pick<Context, 'line' | 'style' | 'headwear' | 'activity' | 'modest' | 'footwear'>): Build =>
  ({ line: c.line ?? 'everyday', style: c.style, headwear: c.headwear, activity: c.activity ?? 'general', modest: c.modest ?? false, footwear: c.footwear ?? 'shoes' })
const slotsOf = (c: Context): Slot[] => activeSlotsFor(buildOf(c))
const isSport = (c: Context) => c.line === 'sport'
const score = (look: Look, c: Context) => scoreLook(look, c.mood) + (isSport(c) ? sportBonus(look, c.mood, c.activity) : 0)

export const signature = (pieces: Partial<Record<Slot, { id: string }>>) => SLOTS.map((s) => pieces[s]?.id ?? '-').join('|')
export const outfitSignature = (o: Outfit) =>
  signature(Object.fromEntries(SLOTS.filter((s) => o.pieces[s]).map((s) => [s, o.pieces[s]!.paint])))

function missingMessage(missing: Slot[], sport: boolean): string {
  const names = missing.map((s) => ({ head: 'headwear', top: 'tops', bottom: 'bottoms', shoes: 'shoes' })[s])
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0]
  return `Your ${sport ? 'activewear' : 'wardrobe'} needs at least one colour for ${list}. Add some in Wardrobe, or turn off "Use only my wardrobe".`
}

function sameMessage(ctx: Context): string {
  return ctx.wardrobeOnly
    ? `This is the only combination your ${isSport(ctx) ? 'activewear' : 'wardrobe'} allows right now. Unlock a colour or add another in Wardrobe.`
    : 'This is the only combination left with these locks. Unlock a colour to mix something new.'
}

/** Which colours may fill a slot for this mood. */
export function poolFor(slot: Slot, ctx: Context): Colour[] {
  let pool: Colour[]
  if (ctx.wardrobeOnly) pool = ctx.wardrobe[slot]
  else {
    pool = COLOURS.filter((c) => {
      if (isSport(ctx) ? SPORT_SKIP.includes(c.family) : c.sportOnly) return false
      if (ctx.mood === 'surprise') return true
      return c.neutral || c.moods.includes(ctx.mood)
    })
    for (const c of ctx.wardrobe[slot]) if (c.custom && !pool.some((p) => p.id === c.id)) pool.push(c)
    if (slot === 'shoes' && ctx.mood !== 'colourful' && ctx.mood !== 'surprise') {
      pool = pool.filter((c) => c.neutral || ctx.wardrobe.shoes.some((w) => w.id === c.id))
    }
  }
  const owned = pool.filter((c) => !ctx.notOwned[slot].includes(c.id))
  return owned.length ? owned : pool
}

function weightOf(c: Colour, slot: Slot, ctx: Context): number {
  let w = 1
  const { mood } = ctx
  if (mood === 'surprise') w = c.neutral ? 1 : 1.2
  else if (mood === 'everyday') w = c.moods.includes('everyday') ? 1 : 0.3
  else if (c.moods.includes(mood)) w = c.neutral ? 1.2 : slot === 'bottom' ? 1.6 : 3
  else w = 0.6
  if (slot === 'shoes') w *= c.neutral ? 2 : mood === 'colourful' ? 0.8 : 0.2
  if (slot === 'bottom') {
    if (c.family === 'denim' || c.family === 'navy' || c.family === 'beige' || c.family === 'brown') w *= 1.5
    if (c.chroma > 0.12) w *= 0.5
  }
  if (slot === 'shoes' && c.lightness < 0.5 && mood === 'pastel') w *= 0.4
  if (isSport(ctx)) {
    if (c.sportOnly) w *= 1.3
    if (slot === 'bottom' && (c.family === 'grey' || c.family === 'sage' || c.id === 'dark-plum')) w *= 1.4
    if (slot === 'shoes' && (c.family === 'white' || c.family === 'grey' || c.family === 'cream')) w *= 2
  }
  if (ctx.wardrobe[slot].some((x) => x.id === c.id)) w *= 1.8
  if (ctx.frequent[slot].includes(c.id)) w *= 1.6
  if (ctx.rejected[slot].includes(c.id)) w *= 0.1
  return w
}

const DESK_LIMIT = 6000
const SAMPLES = 1400

/** Every combination when there are few, otherwise a weighted random sample. */
function* candidates(slots: Slot[], pools: Record<Slot, Colour[]>, ctx: Context, rng: Rng): Generator<Look> {
  const size = slots.reduce((n, s) => n * pools[s].length, 1)
  if (size <= DESK_LIMIT) {
    for (let i = 0; i < size; i++) {
      let k = i
      const look: Look = {}
      for (const s of slots) { look[s] = pools[s][k % pools[s].length]; k = Math.floor(k / pools[s].length) }
      yield look
    }
    return
  }
  if (isSport(ctx)) {
    for (const r of SPORT_RECIPES) {
      if (!r.moods.includes(ctx.mood)) continue
      const found = slots.map((s) => [s, pools[s].find((c) => c.id === r.colours[s])] as const)
      if (found.every(([, c]) => c)) yield Object.fromEntries(found) as Look
    }
  }
  const weights = Object.fromEntries(slots.map((s) => [s, new Map(pools[s].map((c) => [c, weightOf(c, s, ctx)]))])) as Record<Slot, Map<Colour, number>>
  for (let i = 0; i < SAMPLES; i++) {
    const look: Look = {}
    for (const s of slots) look[s] = weightedPick(pools[s], (c) => weights[s].get(c)!, rng)
    // Matching sets are rare by chance but common in real activewear, so propose some.
    if (isSport(ctx) && i % 6 === 0 && pools.top.length > 1 && pools.bottom.includes(look.top!)) look.bottom = look.top
    yield look
  }
}

export function findLook(ctx: Context, locked: Look = {}): Result<Look> {
  const rng = ctx.rng ?? Math.random
  const slots = slotsOf(ctx)
  const pools = {} as Record<Slot, Colour[]>
  for (const s of slots) pools[s] = locked[s] ? [locked[s]] : poolFor(s, ctx)
  const missing = slots.filter((s) => !pools[s].length)
  if (missing.length) return { ok: false, missing, message: missingMessage(missing, isSport(ctx)) }

  const recentIndex = new Map(ctx.recent.map((sig, i) => [sig, i]))
  const lately = ctx.recent.slice(-4).map((s) => s.split('|'))
  const scored: { look: Look; score: number; repeat: number }[] = []
  for (const look of candidates(slots, pools, ctx, rng)) {
    let total = score(look, ctx)
    for (const s of slots) {
      if (locked[s]) continue
      const c = look[s]!
      if (ctx.rejected[s].includes(c.id)) total -= 10
      if (ctx.frequent[s].includes(c.id)) total += 2
      if (ctx.mood !== 'surprise' && ctx.mood !== 'everyday' && s !== 'shoes' && c.moods.includes(ctx.mood) && !c.neutral) total += 2
    }
    if (isSport(ctx) && SPORT_RECIPES.some((r) => r.moods.includes(ctx.mood) && slots.every((s) => r.colours[s] === look[s]!.id))) total += 8
    for (const old of lately) {
      const same = SLOTS.filter((s) => look[s]?.id === old[SLOTS.indexOf(s)] && !locked[s]).length
      total -= same * same * 1.5
    }
    if (ctx.avoidFamilies?.length) {
      for (const s of ['top', 'bottom'] as const)
        if (!locked[s]) total -= 3 * ctx.avoidFamilies.filter((f) => f === `${s}:${look[s]!.family}`).length
    }
    scored.push({ look, score: total, repeat: recentIndex.get(signature(look)) ?? -1 })
  }
  const others = ctx.avoid ? scored.filter((x) => signature(x.look) !== ctx.avoid) : scored
  if (!others.length) return { ok: false, missing: [], message: sameMessage(ctx) }
  const fresh = others.filter((x) => x.repeat < 0)
  if (!fresh.length) {
    // Everything has been worn lately: bring back the one unseen for longest.
    others.sort((a, b) => a.repeat - b.repeat)
    return { ok: true, value: others[0].look }
  }
  fresh.sort((a, b) => b.score - a.score)
  const best = fresh[0].score
  const top = fresh.filter((x) => x.score >= best - 12).slice(0, 60)
  return { ok: true, value: weightedPick(top, (x) => Math.exp((x.score - best) / 6), rng).look }
}

export const garmentFor = (slot: Slot, b: Build, rng: Rng = Math.random): Garment => weightedPick(garmentsFor(slot, b), () => 1, rng)

/** Build a fresh outfit. Locked pieces of `previous` are carried over untouched. */
export function generateOutfit(ctx: Context, locked: Look = {}, previous?: Pieces): Result<Outfit> {
  const rng = ctx.rng ?? Math.random
  const found = findLook(ctx, locked)
  if (!found.ok) return found
  const look = found.value
  const build = buildOf(ctx)
  const pieces: Pieces = {}
  for (const s of activeSlotsFor(build)) {
    const keep = locked[s] && previous?.[s]
    const garment = keep && garmentsFor(s, build).includes(keep.garment) ? keep.garment : garmentFor(s, build, rng)
    pieces[s] = { paint: toPaint(look[s]!), garment, locked: !!locked[s] }
  }
  return {
    ok: true,
    value: {
      id: uid(), pieces, name: nameLook(look, ctx.mood, ctx.recentNames, rng, build.line), why: explainLook(look, build.line, build.footwear === 'socks'),
      mood: ctx.mood, style: ctx.style, headwear: ctx.headwear, line: build.line, createdAt: Date.now(),
      ...(build.line === 'sport' ? { activity: build.activity, modest: build.modest } : {}),
    },
  }
}

export interface Alternative { colour: Colour; score: number }

/** Four to six matching replacements for one slot, with every other colour held still. */
export function alternatives(look: Look, slot: Slot, ctx: Context, limit = 6): Alternative[] {
  const current = look[slot]
  const usable = (c: Colour) => !current || (c.id !== current.id && (ctx.wardrobeOnly || colourDistance(c, current) >= SAME))
  const rank = (pool: Colour[]) => pool
    .filter(usable)
    .map((colour) => ({
      colour,
      score: score({ ...look, [slot]: colour }, ctx)
        - (ctx.rejected[slot].includes(colour.id) ? 12 : 0)
        + (!ctx.wardrobeOnly && ctx.wardrobe[slot].some((c) => c.id === colour.id) ? 5 : 0)
        + (ctx.frequent[slot].includes(colour.id) ? 2 : 0),
    }))
    .sort((a, b) => b.score - a.score)

  let pool = poolFor(slot, ctx)
  if (!ctx.wardrobeOnly) {
    // Practical wardrobe colours are always fair game as a replacement.
    const extra = COLOURS.filter((c) => c.neutral && (isSport(ctx) ? !SPORT_SKIP.includes(c.family) : !c.sportOnly) && !ctx.notOwned[slot].includes(c.id) && !pool.includes(c))
    pool = [...pool, ...extra]
  }
  const ranked = rank(pool)
  const picked: Alternative[] = []
  for (const gap of [0.09, SAME, 0]) {
    for (const alt of ranked) {
      if (picked.length >= limit) break
      if (picked.includes(alt)) continue
      const tooClose = picked.some((p) => colourDistance(p.colour, alt.colour) < gap)
      const crowded = picked.filter((p) => p.colour.family === alt.colour.family).length >= (gap === 0.09 ? 2 : 6)
      if (!tooClose && !crowded) picked.push(alt)
    }
    if (picked.length >= Math.min(4, limit)) break
  }
  return picked.sort((a, b) => b.score - a.score)
}

export function swapBlockedMessage(slot: Slot, wardrobeOnly: boolean): string {
  return wardrobeOnly
    ? `You only have this one colour for ${SLOT_LABEL[slot].toLowerCase()}. Add another in Wardrobe to swap it.`
    : 'No other matching colour found for this piece.'
}
