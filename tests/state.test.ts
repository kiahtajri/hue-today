import { beforeEach, describe, expect, it, vi } from 'vitest'
import { addDays, greeting, weekOf } from '../src/lib/dates'

const mem = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
})
const store = await import('../src/state/store')
const a = await import('../src/state/actions')
const t = a.today()
const day = (d = t) => store.getState().days[d]
const ids = (d = t) => Object.fromEntries(Object.entries(day(d).outfit.pieces).map(([k, p]) => [k, p.paint.id]))

beforeEach(() => { mem.clear(); store.reload() })

describe('daily outfit', () => {
  it('survives a refresh', () => { a.generateFor(t); const before = ids(); store.reload(); expect(ids()).toEqual(before) })
  it('keeps the outfit it replaces in history', () => {
    a.generateFor(t); const first = day().outfit.id; a.generateFor(t)
    expect(store.getState().past[0].outfit.id).toBe(first)
    expect(a.historyRows(store.getState()).map((r) => r.outfit.id)).toContain(first)
  })
  it('undo restores the previous outfit', () => {
    a.generateFor(t); const first = ids(); const undo = a.snapshotDay(t); a.generateFor(t); undo()
    expect(ids()).toEqual(first); expect(store.getState().past).toHaveLength(0)
  })
  it('keeps locked colours when regenerating', () => {
    a.generateFor(t); a.toggleLock(t, 'head'); a.toggleLock(t, 'shoes')
    const { head, shoes } = ids()
    for (let i = 0; i < 8; i++) { a.generateFor(t); expect(ids()).toMatchObject({ head, shoes }); expect(day().outfit.pieces.head!.locked).toBe(true) }
  })
  it('builds around a pinned colour', () => {
    a.generateFor(t); a.generateFor(t, { pin: { slot: 'head', paint: { id: 'blush', name: 'Blush', hex: '#EBD0CB' } } })
    expect(ids().head).toBe('blush'); expect(day().outfit.pieces.head!.locked).toBe(true)
  })
})

describe('refresh my look', () => {
  const sig = () => JSON.stringify(ids())
  it('never paints the same colours twice in a row, in every style', () => {
    for (const line of ['everyday', 'sport'] as const) {
      for (const mood of ['everyday', 'pastel', 'colourful', 'surprise'] as const) {
        a.setPrefs({ line, mood }); a.generateFor(t)
        for (let i = 0; i < 25; i++) { const before = sig(); expect(a.generateFor(t).ok).toBe(true); expect(sig()).not.toBe(before) }
      }
    }
  }, 30000)
  it('keeps style, mood and headwear, and changes every unlocked piece over time', () => {
    a.setPrefs({ line: 'sport', mood: 'pastel', sportHeadwear: 'sports-hijab', activity: 'yoga' })
    a.generateFor(t); const seen = { head: new Set(), top: new Set(), bottom: new Set(), shoes: new Set() }
    for (let i = 0; i < 20; i++) {
      a.generateFor(t); const o = day().outfit
      expect([o.line, o.mood, o.activity, o.pieces.head!.garment]).toEqual(['sport', 'pastel', 'yoga', 'sports-hijab'])
      for (const k of Object.keys(seen) as (keyof typeof seen)[]) if (o.pieces[k]) seen[k].add(o.pieces[k]!.paint.id)
    }
    for (const k of Object.values(seen)) expect(k.size).toBeGreaterThan(1)
  })
  it('respects locks and still finds something new', () => {
    a.generateFor(t); for (const s of ['head', 'top', 'bottom'] as const) a.toggleLock(t, s)
    const { head, top, bottom } = ids()
    for (let i = 0; i < 10; i++) { const before = sig(); a.generateFor(t); expect(ids()).toMatchObject({ head, top, bottom }); expect(sig()).not.toBe(before) }
  })
  it('says so, instead of repeating, when only one combination is possible', () => {
    for (const s of ['head', 'top', 'bottom', 'shoes'] as const) a.toggleOwned(s, 'navy')
    a.setPrefs({ wardrobeOnly: true }); expect(a.generateFor(t).ok).toBe(true)
    const before = sig(); const r = a.generateFor(t)
    expect(r.ok).toBe(false); if (!r.ok) { expect(r.missing).toEqual([]); expect(r.message).toContain('only combination') }
    expect(sig()).toBe(before)
  })
  it('paints the day by itself once, and respects a day cleared on purpose', () => {
    expect(a.dailyDue(t)).toBe(true); expect(a.dailyDue(addDays(t, 1))).toBe(false)
    a.generateFor(t); a.markDaily(t); expect(a.dailyDue(t)).toBe(false)
    a.clearDay(t); expect(a.dailyDue(t)).toBe(false)
    mem.set('hue-today:daily', addDays(t, -1)); expect(a.dailyDue(t)).toBe(true)
  })
})

describe('swapping', () => {
  it('changes only the chosen piece, 60 times over', () => {
    a.generateFor(t)
    for (let i = 0; i < 60; i++) {
      const slot = (['head', 'top', 'bottom', 'shoes'] as const)[i % 4]
      const before = ids(); expect(a.quickSwap(t, slot).ok).toBe(true); const after = ids()
      expect(after[slot]).not.toBe(before[slot])
      expect({ ...after, [slot]: 0 }).toEqual({ ...before, [slot]: 0 })
    }
  })
  it('refuses to swap a locked piece', () => { a.generateFor(t); a.toggleLock(t, 'top'); const b = ids(); expect(a.quickSwap(t, 'top').ok).toBe(false); expect(ids()).toEqual(b) })
  it('"I don\'t own this" swaps it and stops suggesting it', () => {
    a.generateFor(t); const { bottom } = ids(); expect(a.markNotOwned(t, 'bottom').ok).toBe(true)
    expect(ids().bottom).not.toBe(bottom)
    for (let i = 0; i < 15; i++) { a.generateFor(t); expect(ids().bottom).not.toBe(bottom) }
  })
  it('explains when a tiny wardrobe has nothing to swap to', () => {
    for (const s of ['head', 'top', 'bottom', 'shoes'] as const) a.toggleOwned(s, 'navy')
    a.setPrefs({ wardrobeOnly: true })
    expect(a.generateFor(t).ok).toBe(true)
    expect(a.quickSwap(t, 'top').message).toContain('only have this one colour')
  })
  it('explains which category is missing', () => {
    a.toggleOwned('top', 'navy'); a.setPrefs({ wardrobeOnly: true })
    const r = a.generateFor(t); expect(r.ok).toBe(false); expect(day()).toBeUndefined()
  })
})

describe('preferences', () => {
  it('removes and restores headwear without touching the rest', () => {
    a.generateFor(t); const { top, bottom, shoes } = ids()
    a.changeHeadwear('none', t); expect(ids()).toEqual({ top, bottom, shoes })
    a.changeHeadwear('cap', t); expect(ids()).toMatchObject({ top, bottom, shoes }); expect(day().outfit.pieces.head!.garment).toBe('cap')
  })
  it('never alters a planned outfit', () => {
    a.generateFor(t); a.setStatus(t, 'planned'); const b = day().outfit
    expect(a.changeHeadwear('none', t).applied).toBe(false); expect(a.changeStyle('men', t)).toBe(false); expect(day().outfit).toBe(b)
  })
})

describe('planner', () => {
  it('fills a week with variety and leaves existing days alone', () => {
    const week = weekOf(addDays(t, 7))
    a.generateFor(week[2]); const keep = ids(week[2])
    expect(a.generateWeek(week).filled).toBe(6); expect(ids(week[2])).toEqual(keep)
    expect(new Set(week.map((d) => JSON.stringify(ids(d)))).size).toBe(7)
    expect(new Set(week.map((d) => ids(d).top)).size).toBeGreaterThanOrEqual(5)
    expect(new Set(week.map((d) => day(d).outfit.name)).size).toBe(7)
    expect(a.generateWeek(week).filled).toBe(0)
  })
  it('never fills days that have passed', () => { expect(a.generateWeek(weekOf(addDays(t, -7))).filled).toBe(0) })
  it('planning a copy does not link the two days', () => {
    a.generateFor(t); const other = addDays(t, 2); a.planOutfit(other, day().outfit); const b = ids(other); a.quickSwap(t, 'top'); expect(ids(other)).toEqual(b)
  })
})

describe('saved', () => {
  it('saves a snapshot, favourites, deletes and undoes', () => {
    a.generateFor(t); expect(a.toggleSaved(day().outfit)).toBe(true)
    const id = store.getState().saved[0].id
    a.toggleFavourite(id); expect(store.getState().saved[0].favourite).toBe(true)
    const undo = a.deleteSaved(id); expect(store.getState().saved).toHaveLength(0); undo(); expect(store.getState().saved[0].id).toBe(id)
  })
})

describe('wardrobe', () => {
  it('owned and not-owned are mutually exclusive', () => {
    a.setNotOwned('top', 'sage', true); a.toggleOwned('top', 'sage')
    expect(store.getState().wardrobe.top).toMatchObject({ owned: ['sage'], notOwned: [] })
    a.setNotOwned('top', 'sage', true); expect(store.getState().wardrobe.top).toMatchObject({ owned: [], notOwned: ['sage'] })
  })
  it('adds and removes custom colours, rejecting duplicates and blanks', () => {
    expect(a.addCustomColour('Mum\'s scarf', '#AABBCC', ['head']).ok).toBe(true)
    expect(a.addCustomColour('mum\'s scarf', '#AABBCC', []).ok).toBe(false)
    expect(a.addCustomColour('  ', '#AABBCC', []).ok).toBe(false)
    const id = store.getState().customColours[0].id; expect(store.getState().wardrobe.head.owned).toEqual([id])
    a.removeCustomColour(id)(); expect(store.getState().wardrobe.head.owned).toEqual([id])
  })
})

describe('storage', () => {
  it.each(['{oops', '[]', 'null', '{"version":99}', '{"version":1,"days":{"2026-13-45":{}},"saved":[null,5],"prefs":{"mood":"neon"}}'])('survives bad data: %s', (raw) => {
    mem.set('hue-today', raw); store.reload(); expect(store.getState().prefs.mood).toBe('pastel'); expect(a.generateFor(t).ok).toBe(true)
  })
  it('keeps unreadable data aside', () => { mem.set('hue-today', '{oops'); store.reload(); expect(mem.get('hue-today:unreadable')).toBe('{oops') })
  it('round-trips a backup', () => {
    a.generateFor(t); a.toggleSaved(day().outfit); const b = ids(); const file = a.exportData(); a.eraseEverything(); expect(day()).toBeUndefined()
    expect(a.importData(file).ok).toBe(true); expect(ids()).toEqual(b); expect(store.getState().saved).toHaveLength(1)
  })
  it('rejects a foreign file without losing anything', () => { a.generateFor(t); const b = ids(); expect(a.importData('{"a":1}').ok).toBe(false); expect(a.importData('nope').ok).toBe(false); expect(ids()).toEqual(b) })
  it('keeps working when storage is full', () => {
    const ls = localStorage.setItem; localStorage.setItem = () => { throw new Error('quota') }
    expect(a.generateFor(t).ok).toBe(true); expect(day()).toBeDefined(); localStorage.setItem = ls
  })
})

describe('dates', () => {
  it('weeks run Monday to Sunday across month and year ends', () => {
    expect(weekOf('2026-12-01')).toEqual(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'])
    expect(weekOf('2027-01-03')[0]).toBe('2026-12-28'); expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
  })
  it('greets by time of day', () => {
    expect(greeting(new Date(2026, 0, 1, 8))).toContain('good morning'); expect(greeting(new Date(2026, 0, 1, 15))).toContain('afternoon'); expect(greeting(new Date(2026, 0, 1, 2))).toContain('night owl')
  })
})
