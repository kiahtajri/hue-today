import { useSyncExternalStore } from 'react'
import { useStore } from '../state/store'
import { toKey } from './dates'

/* The current minute. Re-renders once a minute, and straight away when a sleeping phone wakes. */
const subscribeClock = (cb: () => void) => {
  const id = setInterval(cb, 1000)
  document.addEventListener('visibilitychange', cb)
  return () => { clearInterval(id); document.removeEventListener('visibilitychange', cb) }
}
const minute = () => Math.floor(Date.now() / 60000) * 60000
export const useNow = () => new Date(useSyncExternalStore(subscribeClock, minute))
export const useToday = () => useSyncExternalStore(subscribeClock, () => toKey(new Date()))

export const ROUTES = ['today', 'planner', 'saved', 'wardrobe', 'settings'] as const
export type Route = (typeof ROUTES)[number]
const readRoute = (): Route => {
  const r = location.hash.replace(/^#\/?/, '') as Route
  return ROUTES.includes(r) ? r : 'today'
}
const subscribeHash = (cb: () => void) => { addEventListener('hashchange', cb); return () => removeEventListener('hashchange', cb) }
export const useRoute = () => useSyncExternalStore(subscribeHash, readRoute)
export const go = (r: Route) => { location.hash = `/${r}` }

export function useMedia(query: string): boolean {
  return useSyncExternalStore((cb) => {
    const m = matchMedia(query)
    m.addEventListener('change', cb)
    return () => m.removeEventListener('change', cb)
  }, () => matchMedia(query).matches)
}

export const useReduced = () => {
  const system = useMedia('(prefers-reduced-motion: reduce)')
  return useStore((s) => s.prefs.reducedMotion) || system
}
export const useDark = () => {
  const system = useMedia('(prefers-color-scheme: dark)')
  const theme = useStore((s) => s.prefs.theme)
  return theme === 'system' ? system : theme === 'dark'
}

/* "Install" offered by the browser, when it has one. */
interface InstallEvent extends Event { prompt(): Promise<void> }
let installEvent: InstallEvent | null = null
const installListeners = new Set<() => void>()
const setInstall = (e: InstallEvent | null) => { installEvent = e; installListeners.forEach((l) => l()) }
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); setInstall(e as InstallEvent) })
addEventListener('appinstalled', () => setInstall(null))
export const useInstall = () => useSyncExternalStore((cb) => { installListeners.add(cb); return () => { installListeners.delete(cb) } }, () => installEvent)
export const clearInstall = () => setInstall(null)
