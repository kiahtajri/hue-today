import { describe, expect, it } from 'vitest'
import { COLOURS, colourById, describeCustom } from '../src/data/colours'
import { hexToLab, hueGap, isHex, labDistance } from '../src/lib/colour'
import { seeded } from '../src/lib/random'
import { alternatives, findLook, generateOutfit, outfitSignature, poolFor, signature, type Context } from '../src/engine/generate'
import { distinctColours, scoreLook, strategyOf, type Look } from '../src/engine/harmony'
import { explainLook, widestPairFirst } from '../src/engine/describe'
import { HEADWEAR, MOODS, SLOTS, STYLES, type Slot } from '../src/types'

const slots = <T,>(f: (s: Slot) => T) => Object.fromEntries(SLOTS.map((s) => [s, f(s)])) as Record<Slot, T>
const C = (id: string) => colourById(id)!
const ctx = (o: Partial<Context> = {}): Context => ({
  mood: 'pastel', style: 'women', headwear: 'hijab', wardrobeOnly: false,
  wardrobe: slots(() => []), frequent: slots(() => []), notOwned: slots(() => []), rejected: slots(() => []),
  recent: [], recentNames: [], rng: seeded(1), ...o,
})
const look = (head: string, top: string, bottom: string, shoes: string): Look => ({ head: C(head), top: C(top), bottom: C(bottom), shoes: C(shoes) })

describe('colour database', () => {
  it('has 60+ valid, uniquely named, distinguishable colours', () => {
    expect(COLOURS.length).toBeGreaterThanOrEqual(60)
    expect(new Set(COLOURS.map((c) => c.id)).size).toBe(COLOURS.length)
    for (const c of COLOURS) { expect(isHex(c.hex)).toBe(true); expect(c.moods.length).toBeGreaterThan(0) }
    for (let i = 0; i < COLOURS.length; i++) for (let j = 0; j < i; j++)
      expect(labDistance(hexToLab(COLOURS[i].hex), hexToLab(COLOURS[j].hex)), `${COLOURS[i].name} / ${COLOURS[j].name}`).toBeGreaterThan(0.008)
  })
  it('contains no neon', () => { for (const c of COLOURS) expect(c.chroma, c.name).toBeLessThan(0.2) })
  it('classifies custom colours sensibly', () => {
    const f = (hex: string) => describeCustom({ id: 'x', name: 'x', hex }).family
    expect(f('#111111')).toBe('black'); expect(f('#FFFFFF')).toBe('white'); expect(f('#F5B6CD')).toBe('pink')
    expect(f('#1F3A93')).toBe('blue'); expect(f('#1E2A44')).toBe('navy'); expect(f('#7B4B2A')).toBe('brown')
  })
})

describe('harmony scoring', () => {
  const nice = scoreLook(look('dusty-pink', 'buttercream', 'sage', 'taupe'), 'pastel')
  it('ranks the brief\'s own example as lovely', () => expect(nice).toBeGreaterThan(58))
  it.each([
    ['all black', look('black', 'black', 'black', 'black')],
    ['all white', look('white', 'off-white', 'ivory', 'white')],
    ['near-identical pinks', look('rose-milk', 'rose-milk', 'dusty-pink', 'dusty-pink')],
    ['a loud clash', look('cherry-red', 'tangerine', 'orchid', 'emerald')],
  ])('marks down %s', (_, l) => { for (const m of MOODS) expect(scoreLook(l, m)).toBeLessThan(nice - 15) })
  it('recognises strategies', () => {
    expect(strategyOf(look('black', 'white', 'beige', 'black'))).toBe('neutrals')
    expect(strategyOf(look('lavender', 'wisteria', 'white', 'grey'))).toBe('tonal')
    expect(strategyOf(look('dusty-pink', 'white', 'grey', 'grey'))).toBe('neutral-accent')
  })
})

describe('generation', () => {
  it.each(MOODS)('%s: 150 looks are wearable, varied, and never repeat', (mood) => {
    const recent: string[] = []
    const rng = seeded(7)
    for (let i = 0; i < 150; i++) {
      const r = generateOutfit(ctx({ mood, recent, rng }))
      if (!r.ok) throw new Error(r.message)
      const sig = outfitSignature(r.value)
      expect(recent).not.toContain(sig)
      recent.push(sig)
      const l = Object.fromEntries(SLOTS.map((s) => [s, C(r.value.pieces[s]!.paint.id)])) as Look
      const n = distinctColours(Object.values(l)).length
      expect(n).toBeGreaterThanOrEqual(2)
      expect(scoreLook(l, mood)).toBeGreaterThan(45)
      expect(r.value.why.length).toBeGreaterThan(30)
      expect(r.value.why).not.toMatch(/undefined|null|\s{2}/)
      expect(r.value.name).toBeTruthy()
    }
    expect(new Set(recent.map((s) => s.split('|')[1])).size).toBeGreaterThan(8)
  })
  it('keeps shoes practical outside playful moods', () => {
    for (const mood of ['everyday', 'pastel', 'earthy'] as const) for (const c of poolFor('shoes', ctx({ mood }))) expect(c.neutral).toBe(true)
  })
  it('supports every style and headwear, with three pieces for none', () => {
    for (const style of STYLES) for (const headwear of HEADWEAR) {
      const r = generateOutfit(ctx({ style, headwear }))
      if (!r.ok) throw new Error()
      expect(!!r.value.pieces.head).toBe(headwear !== 'none')
      if (headwear !== 'none') expect(r.value.pieces.head!.garment).toBe(headwear)
    }
  })
  it('builds around any locked colour', () => {
    for (const c of COLOURS) for (const s of ['head', 'shoes'] as const) {
      const r = findLook(ctx({ mood: 'surprise' }), { [s]: c })
      expect(r.ok && r.value[s]!.id).toBe(c.id)
    }
  })
  it('never suggests colours marked as not owned', () => {
    const notOwned = slots((s) => (s === 'bottom' ? COLOURS.filter((c) => c.family !== 'denim').map((c) => c.id) : []))
    for (let i = 0; i < 20; i++) { const r = findLook(ctx({ notOwned, rng: seeded(i) })); expect(r.ok && r.value.bottom!.family).toBe('denim') }
  })
})

describe('swapping', () => {
  it.each(MOODS)('%s: offers 4–6 real alternatives for every slot', (mood) => {
    for (let i = 0; i < 25; i++) {
      const c = ctx({ mood, rng: seeded(i) })
      const r = findLook(c)
      if (!r.ok) throw new Error()
      for (const s of SLOTS) {
        const alts = alternatives(r.value, s, c)
        expect(alts.length).toBeGreaterThanOrEqual(4)
        expect(alts.length).toBeLessThanOrEqual(6)
        expect(new Set(alts.map((a) => a.colour.id)).size).toBe(alts.length)
        for (const a of alts) { expect(a.colour.id).not.toBe(r.value[s]!.id); expect(a.score).toBeGreaterThan(30) }
      }
    }
  })
  it('puts rejected colours last and hides not-owned ones', () => {
    const l = look('dusty-pink', 'buttercream', 'sage', 'taupe')
    const first = alternatives(l, 'bottom', ctx())[0].colour.id
    expect(alternatives(l, 'bottom', ctx({ rejected: slots(() => [first]) }))[0].colour.id).not.toBe(first)
    expect(alternatives(l, 'bottom', ctx({ notOwned: slots(() => [first]) })).map((a) => a.colour.id)).not.toContain(first)
  })
})

describe('limited wardrobes', () => {
  it('names every category that is empty', () => {
    const r = findLook(ctx({ wardrobeOnly: true, wardrobe: { ...slots(() => []), top: [C('white')] } }))
    expect(r.ok).toBe(false)
    if (!r.ok) { expect(r.missing).toEqual(['head', 'bottom', 'shoes']); expect(r.message).toContain('headwear, bottoms and shoes') }
  })
  it('does not ask for headwear when none is worn', () => {
    const r = findLook(ctx({ wardrobeOnly: true, headwear: 'none', wardrobe: { head: [], top: [C('white')], bottom: [C('black')], shoes: [C('black')] } }))
    expect(r.ok).toBe(true)
  })
  it('works with one colour per slot, again and again', () => {
    const wardrobe = { head: [C('black')], top: [C('black')], bottom: [C('black')], shoes: [C('black')] }
    const recent = [signature(findLook(ctx({ wardrobeOnly: true, wardrobe })).ok ? slots(() => C('black')) : {})]
    for (let i = 0; i < 5; i++) expect(findLook(ctx({ wardrobeOnly: true, wardrobe, recent })).ok).toBe(true)
    expect(alternatives(slots(() => C('black')), 'top', ctx({ wardrobeOnly: true, wardrobe }))).toEqual([])
  })
  it('exhausts every unseen combination before repeating, then reuses the oldest', () => {
    const wardrobe = { head: [C('dusty-pink'), C('cream')], top: [C('white'), C('navy')], bottom: [C('denim-blue')], shoes: [C('taupe'), C('white')] }
    const recent: string[] = []
    for (let i = 0; i < 8; i++) { const r = findLook(ctx({ wardrobeOnly: true, wardrobe, recent: [...recent] })); if (!r.ok) throw new Error(); recent.push(signature(r.value)) }
    expect(new Set(recent).size).toBe(8)
    const again = findLook(ctx({ wardrobeOnly: true, wardrobe, recent }))
    expect(again.ok && signature(again.value)).toBe(recent[0])
  })
  it('only ever uses owned colours, including custom ones', () => {
    const mine = describeCustom({ id: 'custom-1', name: 'My mint', hex: '#B5E0CC' })
    const wardrobe = { head: [mine, C('cream')], top: [C('white'), mine], bottom: [C('denim-blue'), C('black')], shoes: [C('taupe')] }
    const c = ctx({ wardrobeOnly: true, wardrobe })
    for (let i = 0; i < 20; i++) { const r = findLook({ ...c, rng: seeded(i) }); if (!r.ok) throw new Error(); for (const s of SLOTS) expect(wardrobe[s]).toContain(r.value[s]) }
  })
})

describe('explanations', () => {
  it('only calls colours opposites when they are', () => {
    expect(explainLook(look('mauve', 'baby-pink', 'sage', 'ivory'))).not.toMatch(/^(Mauve and baby pink|Baby pink and mauve)/)
    for (let i = 0; i < 80; i++) {
      const r = findLook(ctx({ mood: 'surprise', rng: seeded(i) })); if (!r.ok) throw new Error()
      const [a, b] = widestPairFirst(distinctColours(Object.values(r.value).filter((c) => !c.neutral)))
      const text = explainLook(r.value)
      if (/opposite/.test(text)) { expect(hueGap(a.hue, b.hue)).toBeGreaterThanOrEqual(135); expect(text.toLowerCase()).toContain(`${a.name} and ${b.name}`.toLowerCase()) }
    }
  })
  it('reads naturally', () => {
    const t = explainLook(look('dusty-pink', 'buttercream', 'sage', 'taupe'))
    expect(t).toMatch(/^[A-Z]/); expect(t).toContain('Taupe shoes keep the outfit grounded.')
  })
})
