import { useSyncExternalStore } from 'react'

export interface Toast { id: number; text: string; action?: { label: string; run: () => void } }
let current: Toast | null = null
let timer = 0
let count = 0
const listeners = new Set<() => void>()
const set = (t: Toast | null) => { current = t; listeners.forEach((l) => l()) }

export function toast(text: string, action?: Toast['action']) {
  clearTimeout(timer)
  set({ id: ++count, text, action })
  timer = window.setTimeout(() => set(null), action ? 7000 : 4500)
}
export const dismissToast = () => { clearTimeout(timer); set(null) }
/** Only the toast on screen may act, never one that has just been replaced. */
export function runToastAction(id: number) {
  if (current?.id !== id) return
  const run = current.action?.run
  dismissToast()
  run?.()
}
export const useToast = () => useSyncExternalStore((cb) => { listeners.add(cb); return () => { listeners.delete(cb) } }, () => current)
