import { useSyncExternalStore } from 'react'
import { defaultState, join, split, SPORT_KEY, STORAGE_KEY, upgrade, type AppState } from './schema'

let state: AppState = load()
let saveFailed = false
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

function load(): AppState {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(STORAGE_KEY)
    const extra = loadSport()
    return raw ? upgrade(join(JSON.parse(raw), extra)) : extra ? upgrade(join({ ...defaultState() }, extra)) : defaultState()
  } catch {
    // Unreadable data is set aside rather than thrown away.
    try { if (raw) localStorage.setItem(`${STORAGE_KEY}:unreadable`, raw) } catch { /* storage unavailable */ }
    return defaultState()
  }
}

/** Trouble reading the sportswear half must never affect the rest. */
function loadSport(): unknown {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(SPORT_KEY)
    return raw ? JSON.parse(raw) : undefined
  } catch {
    try { if (raw) localStorage.setItem(`${SPORT_KEY}:unreadable`, raw) } catch { /* storage unavailable */ }
    return undefined
  }
}

export const getState = () => state

export function setState(update: (s: AppState) => AppState) {
  const next = update(state)
  if (next === state) return
  state = next
  try {
    const { main, sport } = split(state)
    // Sportswear first: if the second write fails, an outfit may exist twice but is never lost.
    localStorage.setItem(SPORT_KEY, JSON.stringify(sport))
    localStorage.setItem(STORAGE_KEY, JSON.stringify(main))
    saveFailed = false
  } catch {
    saveFailed = true
  }
  emit()
}

export const reload = () => { state = load(); emit() }

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => { listeners.delete(l) }
}

// Keep several open tabs in step.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => { if (e.key === STORAGE_KEY || e.key === SPORT_KEY) reload() })
}

export const useStore = <T,>(select: (s: AppState) => T): T => useSyncExternalStore(subscribe, () => select(state))
export const useSaveFailed = () => useSyncExternalStore(subscribe, () => saveFailed)
