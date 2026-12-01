import { COLOURS, colourById, describeCustom, resolve, toPaint } from '../data/colours'
import { explainLook, nameLook } from '../engine/describe'
import { activeSlots, alternatives, garmentFor, generateOutfit, outfitSignature, swapBlockedMessage, type Alternative, type Context, type Result } from '../engine/generate'
import type { Look } from '../engine/harmony'
import { addDays, fromKey, toKey, weekOf } from '../lib/dates'
import { uid, weightedPick } from '../lib/random'
import { GARMENTS_FOR } from '../data/moods'
import { SLOTS, type Colour, type Headwear, type Mood, type Outfit, type Paint, type Slot, type Style } from '../types'
import { defaultState, LIMITS, upgrade, emptyWardrobe, type AppState, type DayEntry, type Prefs, type Status } from './schema'
import { getState, setState } from './store'

const DAY = 864e5
export const today = () => toKey(new Date())
const isProtected = (e?: DayEntry) => !!e && e.status !== 'draft'

/* ---------------------------------------------------------------- context */

export function wardrobeColours(s: AppState, slot: Slot): Colour[] {
  return s.wardrobe[slot].owned.flatMap((id) => {
    const known = colourById(id)
    if (known) return [known]
    const custom = s.customColours.find((c) => c.id === id)
    return custom ? [describeCustom(custom)] : []
  })
}

const perSlot = <T,>(f: (s: Slot) => T) => Object.fromEntries(SLOTS.map((s) => [s, f(s)])) as Record<Slot, T>

export function contextFor(s: AppState, over: Partial<Context> = {}, date?: string): Context {
  const now = Date.now()
  const recent = s.recent.filter((r) => now - r.at < 30 * DAY)
  // Outfits planned within 30 days either side count as recent too.
  const anchor = date ?? today()
  const planned = Object.entries(s.days).filter(([k]) => k !== date && Math.abs(fromKey(k).getTime() - fromKey(anchor).getTime()) < 30 * DAY)
  return {
    mood: s.prefs.mood, style: s.prefs.style, headwear: s.prefs.headwear, wardrobeOnly: s.prefs.wardrobeOnly,
    wardrobe: perSlot((x) => wardrobeColours(s, x)),
    frequent: perSlot((x) => s.wardrobe[x].frequent),
    notOwned: perSlot((x) => s.wardrobe[x].notOwned),
    rejected: perSlot((x) => s.rejected.filter((r) => r.slot === x && now - r.at < 3 * DAY).slice(-12).map((r) => r.id)),
    recent: [...planned.map(([, e]) => outfitSignature(e.outfit)), ...recent.map((r) => r.sig)],
    recentNames: [...planned.map(([, e]) => e.outfit.name), ...recent.slice(-25).map((r) => r.name)],
    ...over,
  }
}

export const lookOf = (o: Outfit): Look =>
  Object.fromEntries(SLOTS.filter((s) => o.pieces[s]).map((s) => [s, resolve(o.pieces[s]!.paint)]))

const remember = (s: AppState, o: Outfit): AppState => ({
  ...s,
  recent: [...s.recent, { sig: outfitSignature(o), name: o.name, at: Date.now() }].slice(-LIMITS.recent),
})

/** Put an outfit on a date, keeping whatever it replaces in the history. */
function place(s: AppState, date: string, outfit: Outfit, status: Status): AppState {
  const old = s.days[date]
  const past = old && old.outfit.id !== outfit.id
    ? [{ date, outfit: old.outfit, status: old.status, at: Date.now() }, ...s.past].slice(0, LIMITS.past)
    : s.past
  return { ...s, past, days: { ...s.days, [date]: { outfit, status } } }
}

const editDay = (date: string, f: (o: Outfit) => Outfit) =>
  setState((s) => (s.days[date] ? { ...s, days: { ...s.days, [date]: { ...s.days[date], outfit: f(s.days[date].outfit) } } } : s))

/** Recompute name and explanation after a colour change. */
function refresh(o: Outfit, s: AppState, date: string): Outfit {
  const look = lookOf(o)
  const ctx = contextFor(s, {}, date)
  return { ...o, name: nameLook(look, o.mood, [o.name, ...ctx.recentNames], Math.random), why: explainLook(look) }
}

/* ------------------------------------------------------------- generating */

export function generateFor(date: string, over: { pin?: { slot: Slot; paint: Paint }; status?: Status } = {}): Result<Outfit> {
  const s = getState()
  const entry = s.days[date]
  const locked: Look = {}
  if (entry) for (const slot of activeSlots(s.prefs.headwear)) {
    const p = entry.outfit.pieces[slot]
    if (p?.locked) locked[slot] = resolve(p.paint)
  }
  if (over.pin) locked[over.pin.slot] = resolve(over.pin.paint)
  const neighbours = weekOf(date).filter((d) => d !== date && s.days[d])
  const avoidFamilies = neighbours.flatMap((d) => {
    const l = lookOf(s.days[d].outfit)
    return (['top', 'bottom'] as const).map((x) => `${x}:${l[x]!.family}`)
  })
  const result = generateOutfit(contextFor(s, { avoidFamilies }, date), locked, entry?.outfit.pieces)
  if (result.ok) setState((st) => place(remember(st, result.value), date, result.value, over.status ?? 'draft'))
  return result
}

/** Fill the empty days of a week. Days that already have an outfit are never touched. */
export function generateWeek(days: string[]): { filled: number; error?: string } {
  let filled = 0
  for (const d of days) {
    if (d < today() || getState().days[d]) continue
    const r = generateFor(d, { status: 'planned' })
    if (!r.ok) return { filled, error: r.message }
    filled++
  }
  return { filled }
}

/** Undo support: capture the day, return a function that puts it back. */
export function snapshotDay(date: string): () => void {
  const { days, past } = getState()
  const entry = days[date]
  return () => setState((s) => {
    const next = { ...s.days }
    if (entry) next[date] = entry
    else delete next[date]
    return { ...s, days: next, past }
  })
}

/* --------------------------------------------------------------- swapping */

const ctxForOutfit = (s: AppState, o: Outfit, date: string) => contextFor(s, { mood: o.mood, style: o.style, headwear: o.headwear }, date)

export function alternativesFor(date: string, slot: Slot): Alternative[] {
  const s = getState()
  const o = s.days[date]?.outfit
  return o ? alternatives(lookOf(o), slot, ctxForOutfit(s, o, date)) : []
}

const reject = (s: AppState, slot: Slot, id: string): AppState => ({
  ...s, rejected: [...s.rejected.filter((r) => !(r.slot === slot && r.id === id)), { slot, id, at: Date.now() }].slice(-LIMITS.rejected),
})

export function setColour(date: string, slot: Slot, paint: Paint, lock = false) {
  setState((s) => {
    const entry = s.days[date]
    const piece = entry?.outfit.pieces[slot]
    if (!piece) return s
    let next: AppState = piece.paint.id !== paint.id ? reject(s, slot, piece.paint.id) : s
    next = { ...next, rejected: next.rejected.filter((r) => !(r.slot === slot && r.id === paint.id)) }
    const outfit = refresh({ ...entry.outfit, pieces: { ...entry.outfit.pieces, [slot]: { ...piece, paint, locked: lock || piece.locked } } }, next, date)
    next = remember(next, outfit)
    return { ...next, days: { ...next.days, [date]: { ...entry, outfit } } }
  })
}

export function quickSwap(date: string, slot: Slot): { ok: boolean; message?: string } {
  const s = getState()
  const o = s.days[date]?.outfit
  const piece = o?.pieces[slot]
  if (!o || !piece) return { ok: false }
  if (piece.locked) return { ok: false, message: 'This colour is locked. Unlock it to swap.' }
  const alts = alternativesFor(date, slot)
  if (!alts.length) return { ok: false, message: swapBlockedMessage(slot, s.prefs.wardrobeOnly) }
  const rejected = contextFor(s).rejected[slot]
  const untried = alts.filter((a) => !rejected.includes(a.colour.id))
  const pick = weightedPick(untried.length ? untried : alts, (a) => Math.exp((a.score - alts[0].score) / 8), Math.random)
  setColour(date, slot, toPaint(pick.colour))
  return { ok: true }
}

export function markNotOwned(date: string, slot: Slot): { ok: boolean; message?: string } {
  const o = getState().days[date]?.outfit
  const piece = o?.pieces[slot]
  if (!piece) return { ok: false }
  if (piece.locked) toggleLock(date, slot)
  setNotOwned(slot, piece.paint.id, true)
  return quickSwap(date, slot)
}

export const toggleLock = (date: string, slot: Slot) => editDay(date, (o) => {
  const p = o.pieces[slot]
  return p ? { ...o, pieces: { ...o.pieces, [slot]: { ...p, locked: !p.locked } } } : o
})

/** Tap an illustration to draw a different garment of the same colour. */
export const cycleGarment = (date: string, slot: Exclude<Slot, 'head'>) => editDay(date, (o) => {
  const p = o.pieces[slot]!
  const options = GARMENTS_FOR[o.style][slot]
  const garment = options[(options.indexOf(p.garment) + 1) % options.length]
  return { ...o, pieces: { ...o.pieces, [slot]: { ...p, garment } } }
})

/* ------------------------------------------------------------ preferences */

export const setPrefs = (p: Partial<Prefs>) => setState((s) => ({ ...s, prefs: { ...s.prefs, ...p } }))

/** Returns false when the outfit on that day is kept as is because it was saved or worn. */
export function changeStyle(style: Style, date: string): boolean {
  setPrefs({ style })
  const e = getState().days[date]
  if (!e) return true
  if (isProtected(e) || date < today()) return false
  editDay(date, (o) => {
    const pieces = { ...o.pieces }
    for (const s of ['top', 'bottom', 'shoes'] as const) {
      const p = pieces[s]!
      if (!GARMENTS_FOR[style][s].includes(p.garment)) pieces[s] = { ...p, garment: garmentFor(s, style, o.headwear) }
    }
    return { ...o, style, pieces }
  })
  return true
}

export function changeHeadwear(headwear: Headwear, date: string): { applied: boolean; message?: string } {
  setPrefs({ headwear })
  const s = getState()
  const e = s.days[date]
  if (!e) return { applied: true }
  if (isProtected(e) || date < today()) return { applied: false }
  const pieces = { ...e.outfit.pieces }
  if (headwear === 'none') delete pieces.head
  else if (pieces.head) pieces.head = { ...pieces.head, garment: headwear }
  else {
    const [best] = alternatives(lookOf(e.outfit), 'head', contextFor(s, { mood: e.outfit.mood, headwear }, date))
    if (!best) return { applied: false, message: 'Add a headwear colour in Wardrobe first, or turn off "Use only my wardrobe".' }
    pieces.head = { paint: toPaint(best.colour), garment: headwear, locked: false }
  }
  const hadHead = !!e.outfit.pieces.head
  const changed = { ...e.outfit, headwear, pieces }
  editDay(date, () => (hadHead === !!pieces.head ? changed : refresh(changed, s, date)))
  return { applied: true }
}

export const setMood = (mood: Mood) => setPrefs({ mood })

/** Called on open and at midnight: each new day starts from the default mood. */
export function openDay() {
  const t = today()
  setState((s) => (s.lastOpened === t ? s : { ...s, lastOpened: t, prefs: s.lastOpened ? { ...s.prefs, mood: s.prefs.defaultMood } : s.prefs }))
}

/* ------------------------------------------------------- planner and saved */

export const setStatus = (date: string, status: Status) =>
  setState((s) => (s.days[date] ? { ...s, days: { ...s.days, [date]: { ...s.days[date], status } } } : s))

const copyOf = (o: Outfit): Outfit => ({ ...structuredClone(o), id: uid(), createdAt: Date.now() })

export const planOutfit = (date: string, outfit: Outfit) =>
  setState((s) => place(remember(s, outfit), date, copyOf(outfit), 'planned'))

export const clearDay = (date: string) => setState((s) => {
  const e = s.days[date]
  if (!e) return s
  const days = { ...s.days }
  delete days[date]
  return { ...s, days, past: [{ date, outfit: e.outfit, status: e.status, at: Date.now() }, ...s.past].slice(0, LIMITS.past) }
})

export const isSaved = (s: AppState, o: Outfit) => s.saved.find((x) => outfitSignature(x.outfit) === outfitSignature(o))

/** Returns whether the outfit is saved afterwards. */
export function toggleSaved(o: Outfit): boolean {
  const hit = isSaved(getState(), o)
  setState((s) => hit
    ? { ...s, saved: s.saved.filter((x) => x.id !== hit.id) }
    : { ...s, saved: [{ id: uid(), outfit: copyOf(o), savedAt: Date.now(), favourite: false }, ...s.saved].slice(0, LIMITS.saved) })
  return !hit
}
export const toggleFavourite = (id: string) =>
  setState((s) => ({ ...s, saved: s.saved.map((x) => (x.id === id ? { ...x, favourite: !x.favourite } : x)) }))

export function deleteSaved(id: string): () => void {
  const { saved } = getState()
  const at = saved.findIndex((x) => x.id === id)
  const item = saved[at]
  setState((s) => ({ ...s, saved: s.saved.filter((x) => x.id !== id) }))
  return () => setState((s) => ({ ...s, saved: s.saved.some((x) => x.id === id) ? s.saved : [...s.saved.slice(0, at), item, ...s.saved.slice(at)] }))
}

/* ---------------------------------------------------------------- wardrobe */

const editSlot = (slot: Slot, f: (w: AppState['wardrobe'][Slot]) => AppState['wardrobe'][Slot]) =>
  setState((s) => ({ ...s, wardrobe: { ...s.wardrobe, [slot]: f(s.wardrobe[slot]) } }))
const without = (xs: string[], x: string) => xs.filter((i) => i !== x)
const withIt = (xs: string[], x: string) => [...without(xs, x), x]

export const toggleOwned = (slot: Slot, id: string) => editSlot(slot, (w) => w.owned.includes(id)
  ? { ...w, owned: without(w.owned, id), frequent: without(w.frequent, id) }
  : { ...w, owned: withIt(w.owned, id), notOwned: without(w.notOwned, id) })

export const toggleFrequent = (slot: Slot, id: string) => editSlot(slot, (w) => w.frequent.includes(id)
  ? { ...w, frequent: without(w.frequent, id) }
  : { ...w, owned: withIt(w.owned, id), frequent: withIt(w.frequent, id), notOwned: without(w.notOwned, id) })

export const setNotOwned = (slot: Slot, id: string, notOwned: boolean) => editSlot(slot, (w) => notOwned
  ? { owned: without(w.owned, id), frequent: without(w.frequent, id), notOwned: withIt(w.notOwned, id) }
  : { ...w, notOwned: without(w.notOwned, id) })

export function addCustomColour(name: string, hex: string, slots: Slot[]): { ok: boolean; message?: string } {
  const clean = name.trim().slice(0, 30)
  const s = getState()
  if (!clean) return { ok: false, message: 'Give your colour a name first.' }
  if ([...COLOURS, ...s.customColours].some((c) => c.name.toLowerCase() === clean.toLowerCase())) return { ok: false, message: `There is already a colour called ${clean}.` }
  if (s.customColours.length >= LIMITS.custom) return { ok: false, message: 'That is a lot of colours! Remove one before adding another.' }
  const c = { id: `custom-${uid()}`, name: clean, hex: hex.toUpperCase() }
  setState((st) => ({ ...st, customColours: [...st.customColours, c] }))
  for (const slot of slots) toggleOwned(slot, c.id)
  return { ok: true }
}

export function removeCustomColour(id: string): () => void {
  const { customColours, wardrobe } = getState()
  setState((s) => ({
    ...s, customColours: s.customColours.filter((c) => c.id !== id),
    wardrobe: perSlot((x) => ({ owned: without(s.wardrobe[x].owned, id), frequent: without(s.wardrobe[x].frequent, id), notOwned: without(s.wardrobe[x].notOwned, id) })),
  }))
  return () => setState((s) => ({ ...s, customColours, wardrobe }))
}

export function resetWardrobe(slot?: Slot): () => void {
  const { wardrobe } = getState()
  setState((s) => ({ ...s, wardrobe: slot ? { ...s.wardrobe, [slot]: { owned: [], frequent: [], notOwned: [] } } : emptyWardrobe() }))
  return () => setState((s) => ({ ...s, wardrobe }))
}

/* ------------------------------------------------------------------ backup */

export const exportData = () => JSON.stringify({ app: 'hue-today', exportedAt: new Date().toISOString(), ...getState() }, null, 2)

export function importData(text: string): { ok: boolean; message: string } {
  try {
    const raw = JSON.parse(text)
    if (raw?.app !== 'hue-today') throw new Error('This file is not a hue today. backup.')
    const next = upgrade(raw)
    setState(() => next)
    return { ok: true, message: `Welcome back! Restored ${Object.keys(next.days).length} days and ${next.saved.length} saved outfits.` }
  } catch (e) {
    return { ok: false, message: e instanceof SyntaxError ? 'That file could not be read as JSON. Nothing was changed.' : `${(e as Error).message} Nothing was changed.` }
  }
}

export const eraseEverything = () => setState(() => ({ ...defaultState(), lastOpened: today() }))

/* ----------------------------------------------------------------- history */

export interface HistoryRow { key: string; date: string; outfit: Outfit; status: Status; replaced: boolean }

export function historyRows(s: AppState, t = today()): HistoryRow[] {
  const rows = [
    ...Object.entries(s.days).filter(([d]) => d <= t).map(([date, e]) => ({ key: date + e.outfit.id, date, outfit: e.outfit, status: e.status, replaced: false, at: Infinity })),
    ...s.past.map((p) => ({ key: p.date + p.outfit.id + p.at, date: p.date, outfit: p.outfit, status: p.status, replaced: true, at: p.at })),
  ]
  rows.sort((a, b) => (a.date === b.date ? b.at - a.at : a.date < b.date ? 1 : -1))
  return rows
}

export const tomorrow = () => addDays(today(), 1)
