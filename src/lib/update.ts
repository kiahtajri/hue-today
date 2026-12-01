/**
 * Service worker registration and the "a little refresh!" notice.
 * A new version downloads quietly and waits. It only takes over when the person taps
 * "Update now", or by itself once every window of the app has been closed.
 */
import { useSyncExternalStore } from 'react'

const HOUR = 36e5
let registration: ServiceWorkerRegistration | undefined
let ready = false
const listeners = new Set<() => void>()
const setReady = (v: boolean) => { ready = v; listeners.forEach((l) => l()) }

function watch(worker: ServiceWorker | null) {
  worker?.addEventListener('statechange', () => {
    // With no active worker this is a first visit, not an update.
    if (worker.state === 'installed' && registration?.active) setReady(true)
  })
}

export function startUpdates() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  const start = async () => {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js', { scope: './' })
      registration = reg
      if (reg.waiting && reg.active) setReady(true)
      watch(reg.installing)
      reg.addEventListener('updatefound', () => watch(reg.installing))
      let last = Date.now()
      const check = () => {
        if (document.visibilityState !== 'visible' || Date.now() - last < HOUR) return
        last = Date.now()
        reg.update().catch(() => { /* offline: try again later */ })
      }
      document.addEventListener('visibilitychange', check)
      setInterval(check, HOUR / 4)
    } catch { /* service workers unavailable, e.g. private browsing: the app still works online */ }
  }
  if (document.readyState === 'complete') start()
  else addEventListener('load', start, { once: true })
}

/** Reloads this window only, and only because the person asked. Saved data is not touched. */
export function updateNow() {
  const waiting = registration?.waiting
  let done = false
  const reload = () => { if (!done) { done = true; location.reload() } }
  // Another window may already have switched over, leaving only the reload to do.
  if (!waiting) { reload(); return }
  navigator.serviceWorker.addEventListener('controllerchange', reload)
  waiting.postMessage({ type: 'SKIP_WAITING' })
  setTimeout(reload, 4000)
}

/** Hidden until the app is next opened, or an even newer version arrives. */
export const updateLater = () => setReady(false)

export const useUpdateReady = () => useSyncExternalStore((cb) => { listeners.add(cb); return () => { listeners.delete(cb) } }, () => ready)
