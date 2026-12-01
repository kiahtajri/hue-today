/**
 * Ask the browser not to clear this app's data when space runs low or after a quiet spell.
 * Browsers decide for themselves, so this helps but is not a guarantee. The date of the last
 * request is kept outside the app's own data, so nothing in there changes shape.
 */
const ASKED = 'hue-today:persist-asked'
const WEEK = 7 * 864e5

export type Persisted = 'granted' | 'refused' | 'waiting' | 'unsupported'

export async function protectStorage(now = Date.now()): Promise<Persisted> {
  try {
    const storage = navigator.storage
    if (!storage?.persist || !storage.persisted) return 'unsupported'
    if (await storage.persisted()) return 'granted'
    // Firefox shows a question, so a "no" is respected for a week. Installing the app asks afresh,
    // because browsers are more willing to say yes then.
    const mode = matchMedia('(display-mode: standalone)').matches ? 'app' : 'tab'
    const [lastMode, lastAt] = (localStorage.getItem(ASKED) ?? '').split('|')
    if (lastMode === mode && now - Number(lastAt) < WEEK) return 'waiting'
    localStorage.setItem(ASKED, `${mode}|${now}`)
    return (await storage.persist()) ? 'granted' : 'refused'
  } catch {
    return 'unsupported'
  }
}
