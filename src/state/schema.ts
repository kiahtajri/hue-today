import { isHex } from '../lib/colour'
import { isKey } from '../lib/dates'
import { GARMENTS, HEADWEAR, MOODS, SLOTS, STYLES, type Headwear, type Mood, type Outfit, type Paint, type Pieces, type Slot, type Style } from '../types'

export const STORAGE_VERSION = 1
export const STORAGE_KEY = 'hue-today'

export const THEMES = ['light', 'dark', 'system'] as const
export type Theme = (typeof THEMES)[number]

export interface Prefs {
  theme: Theme
  style: Style
  headwear: Headwear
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
  prefs: { theme: 'system', style: 'women', headwear: 'hijab', mood: 'pastel', defaultMood: 'pastel', wardrobeOnly: false, reducedMotion: false, showHex: false, sound: true },
  wardrobe: emptyWardrobe(),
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
  if (!pieces.top || !pieces.bottom || !pieces.shoes || !str(o.id)) return null
  const headwear = oneOf(o.headwear, HEADWEAR, 'none')
  return {
    id: str(o.id, 80), pieces, name: str(o.name, 60) || 'Untitled', why: str(o.why, 600),
    mood: oneOf(o.mood, MOODS, 'everyday'), style: oneOf(o.style, STYLES, 'unisex'),
    headwear: pieces.head ? headwear : 'none', createdAt: num(o.createdAt),
  }
}

export function sanitize(input: unknown): AppState {
  const d = defaultState()
  const o = obj(input)
  const p = obj(o.prefs)
  const prefs: Prefs = {
    theme: oneOf(p.theme, THEMES, d.prefs.theme),
    style: oneOf(p.style, STYLES, d.prefs.style),
    headwear: oneOf(p.headwear, HEADWEAR, d.prefs.headwear),
    mood: oneOf(p.mood, MOODS, d.prefs.mood),
    defaultMood: oneOf(p.defaultMood, MOODS, d.prefs.defaultMood),
    wardrobeOnly: p.wardrobeOnly === true,
    reducedMotion: p.reducedMotion === true,
    showHex: p.showHex === true,
    sound: p.sound !== false, // on unless turned off, including for data saved before it existed
  }
  const w = obj(o.wardrobe)
  const wardrobe = emptyWardrobe()
  for (const s of SLOTS) {
    const x = obj(w[s])
    const owned = ids(x.owned)
    wardrobe[s] = { owned, frequent: ids(x.frequent).filter((i) => owned.includes(i)), notOwned: ids(x.notOwned).filter((i) => !owned.includes(i)) }
  }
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
    version: STORAGE_VERSION, prefs, wardrobe, days, customColours: customColours.slice(0, LIMITS.custom),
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
