import { beforeEach, describe, expect, it, vi } from 'vitest'
import { COLOURS, colourById } from '../src/data/colours'
import { activeSlotsFor, garmentsFor, type Build } from '../src/data/lines'
import { SPORT_NAMES, SPORT_RECIPES } from '../src/data/sport'
import { garment } from '../src/art/garments'
import { alternatives, generateOutfit, outfitSignature, poolFor, type Context } from '../src/engine/generate'
import { distinctColours, scoreLook, sportBonus, type Look } from '../src/engine/harmony'
import { explainLook } from '../src/engine/describe'
import { seeded } from '../src/lib/random'
import { addDays, weekOf } from '../src/lib/dates'
import { ACTIVITIES, FOOTWEAR, GARMENTS, MOODS, SLOTS, SPORT_HEADWEAR, STYLES, type Slot } from '../src/types'

const mem = new Map<string, string>()
vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) })
const store = await import('../src/state/store')
const a = await import('../src/state/actions')
const { join, split, sanitize } = await import('../src/state/schema')
const t = a.today()
const day = (d = t) => store.getState().days[d]
const ids = (d = t) => Object.fromEntries(Object.entries(day(d).outfit.pieces).map(([k, p]) => [k, p.paint.id]))
const none = <T,>(f: () => T) => Object.fromEntries(SLOTS.map((s) => [s, f()])) as Record<Slot, T>
const C = (id: string) => colourById(id)!
const ctx = (o: Partial<Context> = {}): Context => ({ mood: 'pastel', style: 'women', headwear: 'sports-hijab', line: 'sport', activity: 'general', modest: true, footwear: 'shoes', wardrobeOnly: false, wardrobe: none(() => []), frequent: none(() => []), notOwned: none(() => []), rejected: none(() => []), recent: [], recentNames: [], rng: seeded(3), ...o })
const lookOf = (p: object) => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, C((v as { paint: { id: string } }).paint.id)])) as Look

beforeEach(() => { mem.clear(); store.reload(); a.setLine('sport') })

describe('sportswear wardrobe', () => {
  it('draws every garment', () => { for (const g of GARMENTS) { const p = garment(g, '#D1A9B4'); expect(p.layers.length).toBeGreaterThan(5); expect(p.outline).not.toContain('NaN') } })
  it('has something to wear for every combination, and modest always covers', () => {
    const open = ['sports-tee', 'sports-tank', 'sports-shorts']
    for (const style of STYLES) for (const activity of ACTIVITIES) for (const headwear of SPORT_HEADWEAR) for (const modest of [true, false]) for (const footwear of FOOTWEAR) {
      const b: Build = { line: 'sport', style, headwear, activity, modest, footwear }
      for (const s of activeSlotsFor(b)) { const g = garmentsFor(s, b); expect(g.length).toBeGreaterThan(0); if (modest) for (const x of g) expect(open).not.toContain(x) }
    }
  })
  it('recipes use real colours and names are unique', () => {
    for (const r of SPORT_RECIPES) for (const c of Object.values(r.colours)) expect(C(c), c).toBeTruthy()
    expect(new Set(SPORT_NAMES.map((n) => n.name)).size).toBe(SPORT_NAMES.length)
  })
})

describe('sportswear colours', () => {
  it.each(MOODS)('%s: 80 looks are wearable, fresh and varied', (mood) => {
    const recent: string[] = []; const names: string[] = []; const rng = seeded(11); let dark = 0; const tops = new Set()
    for (let i = 0; i < 80; i++) {
      const r = generateOutfit(ctx({ mood, recent, recentNames: names.slice(-25), rng })); if (!r.ok) throw new Error(r.message)
      const l = lookOf(r.value.pieces); names.push(r.value.name)
      expect(recent).not.toContain(outfitSignature(r.value)); recent.push(outfitSignature(r.value)); tops.add(l.top!.id)
      expect(scoreLook(l, mood) + sportBonus(l, mood)).toBeGreaterThan(45); expect(distinctColours(Object.values(l)).length).toBeGreaterThan(1)
      for (const c of Object.values(l)) expect(c.family).not.toBe('denim')
      if (l.top!.lightness < 0.45 && l.bottom!.lightness < 0.45 && l.top!.neutral && l.bottom!.neutral) dark++
      expect(r.value.why).not.toMatch(/undefined|null|\s{2}/); expect(r.value.line).toBe('sport')
    }
    expect(dark).toBe(0); expect(tops.size).toBeGreaterThan(8); expect(new Set(names).size).toBeGreaterThan(15)
  })
  it('marks down black on black', () => { const l = (top: string) => ({ head: C('black'), top: C(top), bottom: C('black'), shoes: C('white') }); expect(sportBonus(l('black'), 'everyday')).toBeLessThan(sportBonus(l('dusty-pink'), 'everyday') - 15) })
  it('lime only appears in colourful and surprise; never in everyday clothes', () => {
    const has = (o: Partial<Context>) => poolFor('top', ctx(o)).some((c) => c.id === 'lime-green')
    expect(has({ mood: 'colourful' })).toBe(true); expect(has({ mood: 'pastel' })).toBe(false); expect(has({ mood: 'colourful', line: 'everyday', headwear: 'hijab' })).toBe(false)
  })
  it('everyday suggestions and swaps never use sportswear-only colours', () => {
    for (const mood of MOODS) for (let i = 0; i < 8; i++) { const c = ctx({ line: 'everyday', headwear: 'hijab', mood, rng: seeded(i) }); const r = generateOutfit(c); if (!r.ok) throw new Error(); const l = lookOf(r.value.pieces); for (const s of SLOTS) { expect(l[s]!.sportOnly).toBeFalsy(); for (const x of alternatives(l, s, c)) expect(x.colour.sportOnly).toBeFalsy() } }
  })
  it('colours never depend on gender', () => { for (const mood of MOODS) for (const s of SLOTS) { const p = STYLES.map((style) => poolFor(s, ctx({ mood, style })).map((c) => c.id).join()); expect(new Set(p).size).toBe(1) } })
  it.each(MOODS)('%s: swaps offer 4-6 matches for every piece', (mood) => {
    for (const activity of ACTIVITIES) { const c = ctx({ mood, activity }); const r = generateOutfit(c); if (!r.ok) throw new Error(); const l = lookOf(r.value.pieces); for (const s of SLOTS) { const n = alternatives(l, s, c).length; expect(n).toBeGreaterThanOrEqual(4); expect(n).toBeLessThanOrEqual(6) } }
  })
  it('explains shoes, socks and bare feet', () => {
    const l = { top: C('lavender'), bottom: C('charcoal'), shoes: C('white') }
    expect(explainLook(l, 'sport')).toContain('White shoes'); expect(explainLook(l, 'sport', true)).toContain('White grip socks'); expect(explainLook({ top: l.top, bottom: l.bottom }, 'sport')).not.toMatch(/shoes|socks/)
  })
  it('only calls real matches a set', () => {
    const l = (b: string) => explainLook({ head: C('dusty-pink'), top: C('periwinkle'), bottom: C(b), shoes: C('white') }, 'sport')
    expect(l('heather-grey')).not.toContain('Matching'); expect(l('periwinkle')).toContain('Matching')
  })
  it('uses the hand-picked sets with their names', () => {
    const r = SPORT_RECIPES[0]; const only = Object.fromEntries(SLOTS.map((s) => [s, [C(r.colours[s])]])) as Record<Slot, typeof COLOURS>
    const o = generateOutfit(ctx({ wardrobeOnly: true, wardrobe: only })); expect(o.ok && o.value.name).toBe('Pilates Princess')
  })
})

describe('using it', () => {
  it('generates, survives reload, swaps one piece and keeps locks', () => {
    a.generateFor(t); expect(day().outfit.line).toBe('sport'); const x = ids(); store.reload(); expect(ids()).toEqual(x)
    a.quickSwap(t, 'top'); const y = ids(); expect(y.top).not.toBe(x.top); expect({ ...y, top: 0 }).toEqual({ ...x, top: 0 })
    a.toggleLock(t, 'head'); for (let i = 0; i < 5; i++) { a.generateFor(t); expect(ids().head).toBe(y.head) }
    expect(a.quickSwap(t, 'head').ok).toBe(false)
  })
  it('switching style never changes the outfit already there, and the mood stays', () => {
    a.setMood('earthy'); a.generateFor(t); const o = day().outfit; a.setLine('everyday'); expect(day().outfit).toBe(o); expect(store.getState().prefs.mood).toBe('earthy')
    a.changeHeadwear('cap', t); a.changeStyle('men', t); expect(day().outfit).toBe(o); expect(store.getState().prefs).toMatchObject({ headwear: 'cap', sportHeadwear: 'sports-hijab' })
    a.generateFor(t); expect(day().outfit.line).toBe('everyday'); expect(store.getState().past[0].outfit.id).toBe(o.id)
  })
  it('locked colours carry over between styles, with a suitable garment', () => {
    a.generateFor(t); a.toggleLock(t, 'top'); const { top } = ids(); a.setLine('everyday'); a.generateFor(t); expect(ids().top).toBe(top); expect(['blouse', 'sweater', 'cardigan', 'tee', 'shirt']).toContain(day().outfit.pieces.top!.garment)
  })
  it('activity, modest and footwear re-dress the suggestion but keep its colours', () => {
    a.generateFor(t); const { head, top, bottom } = ids()
    a.changeModest(false, t); a.changeActivity('hiking', t); expect(day().outfit.pieces.shoes!.garment).toBe('hiking-shoes'); expect(day().outfit.activity).toBe('hiking')
    a.changeActivity('yoga', t); a.changeFootwear('socks', t); expect(day().outfit.pieces.shoes!.garment).toBe('grip-socks'); expect(day().outfit.why).toContain('grip socks')
    a.changeFootwear('none', t); expect(ids()).toEqual({ head, top, bottom }); expect(day().outfit.why).not.toMatch(/shoes|socks/)
    store.reload(); expect(ids()).toEqual({ head, top, bottom })
    a.changeActivity('running', t); expect(day().outfit.pieces.shoes!.garment).toBe('running-shoes'); expect(ids()).toMatchObject({ head, top, bottom })
    a.changeHeadwear('none', t); expect(ids().head).toBeUndefined(); a.changeHeadwear('visor', t); expect(day().outfit.pieces.head!.garment).toBe('visor')
  })
  it('two-piece outfits work everywhere', () => {
    a.setPrefs({ activity: 'pilates', footwear: 'none', sportHeadwear: 'none' }); a.generateFor(t); expect(Object.keys(ids())).toEqual(['top', 'bottom']); expect(a.quickSwap(t, 'top').ok).toBe(true); expect(a.alternativesFor(t, 'bottom').length).toBeGreaterThanOrEqual(4); a.changeStyle('men', t); expect(Object.keys(ids())).toEqual(['top', 'bottom'])
  })
  it('never alters a kept outfit', () => { a.generateFor(t); a.setStatus(t, 'planned'); const o = day().outfit; expect(a.changeActivity('gym', t).applied).toBe(false); expect(a.changeModest(false, t).applied).toBe(false); expect(day().outfit).toBe(o) })
  it('plans a week mixing both styles', () => {
    const w = weekOf(addDays(t, 7)); a.generateFor(w[0]); a.generateFor(w[2]); a.setLine('everyday'); expect(a.generateWeek(w).filled).toBe(5); store.reload()
    expect(w.map((d) => day(d).outfit.line)).toEqual(['sport', 'everyday', 'sport', 'everyday', 'everyday', 'everyday', 'everyday'])
  })
  it('a swap follows the outfit, not the current style', () => { a.generateFor(t); a.setLine('everyday'); for (let i = 0; i < 12; i++) { a.quickSwap(t, 'bottom'); expect(C(ids().bottom).family).not.toBe('denim') } })
  it('saves, favourites and plans', () => { a.generateFor(t); a.toggleSaved(day().outfit); a.planOutfit(addDays(t, 3), store.getState().saved[0].outfit); store.reload(); expect(store.getState().saved[0].outfit.line).toBe('sport'); expect(day(addDays(t, 3)).outfit.activity).toBe('general') })
})

describe('wardrobe', () => {
  const fill = (c: 'wardrobe' | 'activewear', id: string) => { for (const s of SLOTS) a.toggleOwned(s, id, c) }
  it('is shared until separated, then starts as a copy', () => {
    fill('wardrobe', 'navy'); fill('wardrobe', 'white'); a.setPrefs({ wardrobeOnly: true }); a.generateFor(t); expect(Object.values(ids()).every((x) => ['navy', 'white'].includes(x))).toBe(true)
    a.setSplitWardrobe(true); expect(store.getState().activewear).toEqual(store.getState().wardrobe)
  })
  it('keeps the two apart, and never overwrites activewear by toggling', () => {
    fill('wardrobe', 'navy'); a.setSplitWardrobe(true); fill('activewear', 'sage'); fill('activewear', 'navy'); a.setPrefs({ wardrobeOnly: true })
    a.generateFor(t); expect(new Set(Object.values(ids()))).toEqual(new Set(['sage'])); a.setLine('everyday'); a.generateFor(t); expect(new Set(Object.values(ids()))).toEqual(new Set(['navy']))
    a.setSplitWardrobe(false); a.setSplitWardrobe(true); expect(store.getState().activewear.top.owned).toEqual(['sage']); store.reload(); expect(store.getState().activewear.top.owned).toEqual(['sage'])
  })
  it('explains what activewear is missing', () => { a.setSplitWardrobe(true); a.toggleOwned('top', 'sage', 'activewear'); a.setPrefs({ wardrobeOnly: true }); const r = a.generateFor(t); expect(!r.ok && r.message).toContain('activewear needs at least one colour for headwear, bottoms and shoes') })
  it("\"I don't own this\" applies to the right wardrobe", () => { a.setSplitWardrobe(true); a.generateFor(t); const { top } = ids(); a.markNotOwned(t, 'top'); expect(store.getState().activewear.top.notOwned).toContain(top); expect(store.getState().wardrobe.top.notOwned).toEqual([]) })
})

describe('data safety', () => {
  it('reads data from before sportswear unchanged', () => {
    const old = { version: 1, prefs: { headwear: 'cap', style: 'men', mood: 'earthy', theme: 'dark' }, wardrobe: { top: { owned: ['sage'], frequent: ['sage'], notOwned: ['navy'] } } }
    const s = sanitize(old); expect(s.prefs).toMatchObject({ headwear: 'cap', style: 'men', mood: 'earthy', theme: 'dark', line: 'everyday', sportHeadwear: 'sports-cap', modest: false }); expect(s.wardrobe.top).toEqual(old.wardrobe.top)
    expect(sanitize({ version: 1, prefs: { headwear: 'hijab' } }).prefs).toMatchObject({ sportHeadwear: 'sports-hijab', modest: true })
  })
  it('the main key never contains anything an older version would not understand', () => {
    a.generateFor(t); a.toggleSaved(day().outfit); a.generateFor(t); const main = mem.get('hue-today')!
    for (const w of ['sports-', 'leggings', 'joggers', 'activewear', 'sportHeadwear', '"line":"sport"']) expect(main).not.toContain(w)
    expect(JSON.parse(main).version).toBe(1)
  })
  it('an older window saving over the main key loses nothing sporty', () => {
    const d2 = addDays(t, 1); a.generateFor(t); a.toggleSaved(day().outfit); a.setLine('everyday'); a.generateFor(d2); a.toggleSaved(day(d2).outfit)
    const before = store.getState(); const m = JSON.parse(mem.get('hue-today')!); for (const k of Object.keys(m.days)) delete m.days[k].outfit.line; for (const x of m.saved) delete x.outfit.line; mem.set('hue-today', JSON.stringify({ ...m, prefs: { ...m.prefs, showHex: true } })); store.reload()
    const s = store.getState(); expect(s.days).toEqual(before.days); expect(s.saved).toEqual(before.saved); expect(s.prefs.showHex).toBe(true)
  })
  it('if both halves hold a day, the newer wins and the other is kept in history', () => {
    const o = (id: string, line: string, createdAt: number) => ({ status: 'draft', outfit: { id, line, createdAt, name: id } })
    for (const [m, s, win] of [[1, 2, 'S'], [3, 2, 'M']] as const) { const j = join({ version: 1, days: { [t]: o('M', 'everyday', m) } }, { days: { [t]: o('S', 'sport', s) } }) as { days: Record<string, { outfit: { id: string } }>; past: { outfit: { id: string } }[] }; expect(j.days[t].outfit.id).toBe(win); expect(j.past.map((x) => x.outfit.id)).toEqual([win === 'S' ? 'M' : 'S']) }
  })
  it('broken sportswear data never harms the rest', () => { a.setLine('everyday'); a.generateFor(t); const x = ids(); mem.set('hue-today:sport', '{oops'); store.reload(); expect(ids()).toEqual(x); expect(mem.get('hue-today:sport:unreadable')).toBe('{oops') })
  it('splits and joins without loss', () => { a.generateFor(t); a.generateFor(addDays(t, 1)); a.setLine('everyday'); a.generateFor(addDays(t, 2)); const s = store.getState(); const { main, sport } = split(s); expect(sanitize(join(JSON.parse(JSON.stringify(main)), JSON.parse(JSON.stringify(sport))))).toEqual(s) })
  it('backs up and restores both styles', () => { a.generateFor(t); a.toggleSaved(day().outfit); const f = a.exportData(); const s = store.getState(); a.eraseEverything(); expect(JSON.parse(mem.get('hue-today:sport')!).saved).toEqual([]); expect(a.importData(f).ok).toBe(true); expect(store.getState()).toEqual(s) })
})
