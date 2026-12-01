import { beforeEach, describe, expect, it, vi } from 'vitest'
import { protectStorage } from '../src/lib/persist'

const mem = new Map<string, string>()
let standalone = false
const browser = (storage: unknown) => {
  vi.stubGlobal('navigator', { storage })
  vi.stubGlobal('matchMedia', () => ({ matches: standalone }))
  vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) })
}
beforeEach(() => { mem.clear(); standalone = false })

describe('storage protection', () => {
  it('is skipped quietly where unsupported or broken', async () => {
    browser(undefined); expect(await protectStorage()).toBe('unsupported')
    browser({ persisted: async () => { throw new Error('no') }, persist: async () => true }); expect(await protectStorage()).toBe('unsupported')
  })
  it('does not ask when already granted', async () => {
    const persist = vi.fn(); browser({ persisted: async () => true, persist })
    expect(await protectStorage()).toBe('granted'); expect(persist).not.toHaveBeenCalled()
  })
  it('never nags, but asks again after a week or once installed', async () => {
    const persist = vi.fn(async () => false); browser({ persisted: async () => false, persist })
    expect(await protectStorage(1e12)).toBe('refused'); expect(await protectStorage(1e12 + 6e8)).toBe('waiting')
    expect(await protectStorage(1e12 + 6.1e8)).toBe('refused')
    standalone = true; expect(await protectStorage(1e12 + 6.2e8)).toBe('refused'); expect(persist).toHaveBeenCalledTimes(3)
  })
  it('only ever writes its own key', async () => { browser({ persisted: async () => false, persist: async () => true }); expect(await protectStorage()).toBe('granted'); expect([...mem.keys()]).toEqual(['hue-today:persist-asked']) })
})
