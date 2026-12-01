import { isHex } from '../lib/colour'
import { isKey } from '../lib/dates'
import { ACTIVITIES, FOOTWEAR, GARMENTS, HEADWEAR, LINES, MOODS, SLOTS, SPORT_HEADWEAR, STYLES, type Activity, type EverydayHeadwear, type Footwear, type Headwear, type Line, type SportHeadwear, type Mood, type Outfit, type Paint, type Pieces, type Slot, type Style } from '../types'

export const STORAGE_VERSION = 1
export const STORAGE_KEY = 'hue-today'

export const THEMES = ['light', 'dark', 'system'] as const
export type Theme = (typeof THEMES)[number]

export interface Prefs {
  theme: Theme
  style: Style
  headwear: EverydayHeadwear
  /** Outfit style, and the choices that belong to sportswear. */
  line: Line
  activity: Activity
  sportHeadwear: SportHeadwear
  modest: boolean
  footwear: Footwear
  /** Keep a separate set of activewear colours. */
  splitWardrobe: boolean
  mood: Mood
  defaultMood: Mood
  wardrobeOnly: boolean
  reducedMotion: boolean
  showHex: boolean
  sound: boolean
}
export interface SlotWardrobe { owned: string[]; frequent: string[]; notOwned: string[] }

/** draft = suggested today, planned = deliberately kept, worn = worn. */
export const STATUSES = ['draft', 'planned', 'worn'] as const
export type Status = (typeof STATUSES)[number]
export interface DayEntry { outfit: Outfit; status: Status }
export interface SavedOutfit { id: string; outfit: Outfit; savedAt: number; favourite: boolean }
/** An outfit that was replaced on its day; the days themselves hold the rest of the history. */
export interface PastOutfit { date: string; outfit: Outfit; status: Status; at: number }

export interface AppState {
  version: number
  prefs: Prefs
  wardrobe: Record<Slot, SlotWardrobe>
  activewear: Record<Slot, SlotWardrobe>
  customColours: Paint[]
  days: Record<string, DayEntry>
  saved: SavedOutfit[]
  past: PastOutfit[]
  recent: { sig: string; name: string; at: number }[]
  rejected: { slot: Slot; id: string; at: number }[]
  /** The last day the app was opened, so the mood can reset to the default each morning. */
  lastOpened: string
}

export const LIMITS = { saved: 300, past: 200, recent: 400, rejected: 80, days: 800, custom: 60 }

const emptySlot = (): SlotWardrobe => ({ owned: [], frequent: [], notOwned: [] })
export const emptyWardrobe = (): Record<Slot, SlotWardrobe> => ({ head: emptySlot(), top: emptySlot(), bottom: emptySlot(), shoes: emptySlot() })

export const defaultState = (): AppState => ({
  version: STORAGE_VERSION,
  prefs: { theme: 'system', style: 'women', headwear: 'hijab', line: 'everyday', activity: 'general', sportHeadwear: 'sports-hijab', modest: true, footwear: 'shoes', splitWardrobe: false, mood: 'pastel', defaultMood: 'pastel', wardrobeOnly: false, reducedMotion: false, showHex: false, sound: true },
  wardrobe: emptyWardrobe(),
  activewear: emptyWardrobe(),
  customColours: [],
  days: {},
  saved: [],
  past: [],
  recent: [],
  rejected: [],
  lastOpened: '',
})

/* ---- validation: anything read from disk or a backup file passes through here ---- */
type Obj = Record<string, unknown>
const obj = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {})
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const str = (v: unknown, max = 400) => (typeof v === 'string' ? v.slice(0, max) : '')
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
const oneOf = <T extends string>(v: unknown, options: readonly T[], fallback: T): T => (options.includes(v as T) ? (v as T) : fallback)
const ids = (v: unknown) => [...new Set(arr(v).filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length < 80))]

function paint(v: unknown): Paint | null {
  const o = obj(v)
  const id = str(o.id, 80)
  const name = str(o.name, 40)
  return id && name && isHex(o.hex) ? { id, name, hex: o.hex.toUpperCase() } : null
}

function outfit(v: unknown): Outfit | null {
  const o = obj(v)
  const raw = obj(o.pieces)
  const pieces: Pieces = {}
  for (const s of SLOTS) {
    const p = obj(raw[s])
    const c = paint(p.paint)
    if (c && GARMENTS.includes(p.garment as never)) pieces[s] = { paint: c, garment: p.garment as never, locked: p.locked === true }
  }
  // Outfits saved before outfit styles existed are everyday ones.
  const line = oneOf(o.line, LINES, 'everyday')
  const sport = line === 'sport'
  if (!pieces.top || !pieces.bottom || (!pieces.shoes && !sport) || !str(o.id)) return null
  const headwear: Headwear = sport ? oneOf(o.headwear, SPORT_HEADWEAR, 'none') : oneOf(o.headwear, HEADWEAR, 'none')
  return {
    id: str(o.id, 80), pieces, name: str(o.name, 60) || 'Untitled', why: str(o.why, 600),
    mood: oneOf(o.mood, MOODS, 'everyday'), style: oneOf(o.style, STYLES, 'unisex'),
    headwear: pieces.head ? headwear : 'none', line, createdAt: num(o.createdAt),
    ...(sport ? { activity: oneOf(o.activity, ACTIVITIES, 'general'), modest: o.modest === true } : {}),
  }
}

/** A sporty match for what someone already wears, until they choose for themselves. */
const SPORTY: Record<EverydayHeadwear, SportHeadwear> = { hijab: 'sports-hijab', scarf: 'headband', cap: 'sports-cap', hat: 'visor', none: 'none' }

function closet(v: unknown): Record<Slot, SlotWardrobe> {
  const w = obj(v)
  const out = emptyWardrobe()
  for (const s of SLOTS) {
    const x = obj(w[s])
    const owned = ids(x.owned)
    out[s] = { owned, frequent: ids(x.frequent).filter((i) => owned.includes(i)), notOwned: ids(x.notOwned).filter((i) => !owned.includes(i)) }
  }
  return out
}

export function sanitize(input: unknown): AppState {
  const d = defaultState()
  const o = obj(input)
  const p = obj(o.prefs)
  const everydayHeadwear = oneOf(p.headwear, HEADWEAR, d.prefs.headwear)
  const prefs: Prefs = {
    theme: oneOf(p.theme, THEMES, d.prefs.theme),
    style: oneOf(p.style, STYLES, d.prefs.style),
    headwear: everydayHeadwear,
    line: oneOf(p.line, LINES, 'everyday'),
    activity: oneOf(p.activity, ACTIVITIES, 'general'),
    sportHeadwear: oneOf(p.sportHeadwear, SPORT_HEADWEAR, SPORTY[everydayHeadwear]),
    modest: typeof p.modest === 'boolean' ? p.modest : everydayHeadwear === 'hijab',
    footwear: oneOf(p.footwear, FOOTWEAR, 'shoes'),
    splitWardrobe: p.splitWardrobe === true,
    mood: oneOf(p.mood, MOODS, d.prefs.mood),
    defaultMood: oneOf(p.defaultMood, MOODS, d.prefs.defaultMood),
    wardrobeOnly: p.wardrobeOnly === true,
    reducedMotion: p.reducedMotion === true,
    showHex: p.showHex === true,
    sound: p.sound !== false, // on unless turned off, including for data saved before it existed
  }
  const wardrobe = closet(o.wardrobe)
  const days: AppState['days'] = {}
  for (const [k, v] of Object.entries(obj(o.days)).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, LIMITS.days)) {
    const e = obj(v)
    const f = outfit(e.outfit)
    if (isKey(k) && f) days[k] = { outfit: f, status: oneOf(e.status, STATUSES, 'draft') }
  }
  const saved = arr(o.saved).flatMap((v): SavedOutfit[] => {
    const e = obj(v)
    const f = outfit(e.outfit)
    return f && str(e.id) ? [{ id: str(e.id, 80), outfit: f, savedAt: num(e.savedAt), favourite: e.favourite === true }] : []
  })
  const past = arr(o.past).flatMap((v): PastOutfit[] => {
    const e = obj(v)
    const f = outfit(e.outfit)
    return f && isKey(e.date) ? [{ date: e.date, outfit: f, status: oneOf(e.status, STATUSES, 'draft'), at: num(e.at) }] : []
  })
  const recent = arr(o.recent).flatMap((v) => {
    const e = obj(v)
    return str(e.sig) ? [{ sig: str(e.sig), name: str(e.name, 60), at: num(e.at) }] : []
  })
  const rejected = arr(o.rejected).flatMap((v) => {
    const e = obj(v)
    return SLOTS.includes(e.slot as Slot) && str(e.id) ? [{ slot: e.slot as Slot, id: str(e.id, 80), at: num(e.at) }] : []
  })
  const customColours = arr(o.customColours).map(paint).filter((x): x is Paint => !!x)
  return {
    version: STORAGE_VERSION, prefs, wardrobe, activewear: closet(o.activewear), days, customColours: customColours.slice(0, LIMITS.custom),
    saved: saved.slice(0, LIMITS.saved), past: past.slice(0, LIMITS.past),
    recent: recent.slice(-LIMITS.recent), rejected: rejected.slice(-LIMITS.rejected),
    lastOpened: isKey(o.lastOpened) ? o.lastOpened : '',
  }
}

/** One step per version bump goes here: migrations[1] turns a v1 state into v2, and so on. */
const migrations: Record<number, (s: Obj) => Obj> = {}

export function upgrade(raw: unknown): AppState {
  let o = obj(raw)
  if (typeof o.version !== 'number') throw new Error('This does not look like hue today. data.')
  if (o.version > STORAGE_VERSION) throw new Error('This data comes from a newer version of hue today.')
  for (let v = o.version; v < STORAGE_VERSION; v++) if (migrations[v]) o = migrations[v](o)
  return sanitize(o)
}

/* ---- storage layout ----
 * Sportswear lives under its own key. The main key keeps the exact shape earlier versions know, so an
 * older window that is still open can keep saving without discarding outfits it doesn't understand. */
export const SPORT_KEY = `${STORAGE_KEY}:sport`
const SPORT_PREFS = ['line', 'activity', 'sportHeadwear', 'modest', 'footwear', 'splitWardrobe'] as const

const isSport = (x: { outfit: Outfit }) => x.outfit.line === 'sport'

export function split(s: AppState): { main: Obj; sport: Obj } {
  const prefs: Obj = { ...s.prefs }
  const sportPrefs: Obj = {}
  for (const k of SPORT_PREFS) { sportPrefs[k] = prefs[k]; delete prefs[k] }
  const { activewear, ...rest } = s
  const days = Object.entries(s.days)
  return {
    main: { ...rest, prefs, days: Object.fromEntries(days.filter(([, e]) => !isSport(e))), saved: s.saved.filter((x) => !isSport(x)), past: s.past.filter((x) => !isSport(x)) },
    sport: { version: STORAGE_VERSION, prefs: sportPrefs, activewear, days: Object.fromEntries(days.filter(([, e]) => isSport(e))), saved: s.saved.filter(isSport), past: s.past.filter(isSport) },
  }
}

/** Put the two halves back together. If both hold an outfit for a day, the newer one wins and the other joins the history. */
export function join(main: unknown, sport: unknown): Obj {
  const m = obj(main)
  const x = obj(sport)
  const days: Obj = { ...obj(m.days) }
  const past = [...arr(m.past), ...arr(x.past)]
  for (const [k, v] of Object.entries(obj(x.days))) {
    const other = days[k]
    const at = (e: unknown) => num(obj(obj(e).outfit).createdAt)
    const keepOther = other && at(other) > at(v)
    if (other) { const loser = obj(keepOther ? v : other); past.push({ date: k, outfit: loser.outfit, status: loser.status, at: at(loser) }) }
    if (!keepOther) days[k] = v
  }
  const newest = (key: string) => (a: unknown, b: unknown) => num(obj(b)[key]) - num(obj(a)[key])
  return {
    ...m, prefs: { ...obj(m.prefs), ...obj(x.prefs) }, activewear: x.activewear, days,
    past: past.sort(newest('at')), saved: [...arr(m.saved), ...arr(x.saved)].sort(newest('savedAt')),
  }
}
