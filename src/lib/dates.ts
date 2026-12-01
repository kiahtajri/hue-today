/** Local-timezone date helpers. A day is identified by a 'YYYY-MM-DD' key. */
const pad = (n: number) => String(n).padStart(2, '0')

export const toKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export function fromKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d, 12)
}

export function isKey(s: unknown): s is string {
  return typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && toKey(fromKey(s)) === s
}

export function addDays(key: string, n: number): string {
  const d = fromKey(key)
  d.setDate(d.getDate() + n)
  return toKey(d)
}

/** Monday to Sunday of the week containing `key`. */
export function weekOf(key: string): string[] {
  const monday = addDays(key, -((fromKey(key).getDay() + 6) % 7))
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i))
}

export const daysBetween = (a: string, b: string) => Math.round((fromKey(b).getTime() - fromKey(a).getTime()) / 864e5)

const fmt = (o: Intl.DateTimeFormatOptions) => (key: string) => new Intl.DateTimeFormat('en-GB', o).format(fromKey(key))
export const longDate = fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
export const mediumDate = fmt({ day: 'numeric', month: 'short', year: 'numeric' })
export const shortDate = fmt({ day: 'numeric', month: 'short' })
export const weekday = fmt({ weekday: 'long' })

export const clock = (d: Date) => new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(d)

export function greeting(d: Date): string {
  const h = d.getHours()
  if (h < 5) return 'hello, night owl.'
  if (h < 12) return 'good morning, colourful human.'
  if (h < 17) return 'good afternoon, colourful human.'
  if (h < 21) return 'good evening, colourful human.'
  return 'good night, colourful human.'
}
