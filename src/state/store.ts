import { useSyncExternalStore } from 'react'
import { defaultState, STORAGE_KEY, upgrade, type AppState } from './schema'

let state: AppState = load()
let saveFailed = false
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

function load(): AppState {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(STORAGE_KEY)
    return raw ? upgrade(JSON.parse(raw)) : defaultState()
  } catch {
    // Unreadable data is set aside rather than thrown away.
    try { if (raw) localStorage.setItem(`${STORAGE_KEY}:unreadable`, raw) } catch { /* storage unavailable */ }
    return defaultState()
  }
}

export const getState = () => state

export function setState(update: (s: AppState) => AppState) {
  const next = update(state)
  if (next === state) return
  state = next
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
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
  window.addEventListener('storage', (e) => { if (e.key === STORAGE_KEY) reload() })
}

export const useStore = <T,>(select: (s: AppState) => T): T => useSyncExternalStore(subscribe, () => select(state))
export const useSaveFailed = () => useSyncExternalStore(subscribe, () => saveFailed)
