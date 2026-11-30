import { describe, it, expect, vi, beforeEach } from 'vitest'

const h = vi.hoisted(() => ({ opts: null as null | { onNeedRefresh(): void; onOfflineReady(): void }, update: vi.fn(async () => {}) }))
vi.mock('virtual:pwa-register', () => ({ registerSW: (o: typeof h.opts) => { h.opts = o; return h.update } }))

import { registerPwa, applyPendingUpdate, getPwaState, subscribePwa, resetPwaForTest } from './register'

beforeEach(() => { resetPwaForTest(); h.opts = null; h.update.mockClear() })

describe('pwa registration', () => {
  it('stays unregistered when disabled (development)', () => {
    expect(registerPwa(false)).toBe(false)
    expect(h.opts).toBeNull()
  })
  it('tracks offline-ready and update-ready and notifies subscribers', () => {
    const seen = vi.fn(); registerPwa(true); subscribePwa(seen)
    h.opts!.onOfflineReady(); h.opts!.onNeedRefresh()
    expect(getPwaState()).toEqual({ updateReady: true, offlineReady: true })
    expect(seen).toHaveBeenCalledTimes(2)
  })
  it('never applies an update during an active focus', async () => {
    registerPwa(true); h.opts!.onNeedRefresh()
    expect(await applyPendingUpdate(true)).toBe(false)
    expect(h.update).not.toHaveBeenCalled()
    expect(await applyPendingUpdate(false)).toBe(true)
    expect(h.update).toHaveBeenCalledWith(true)
  })
  it('does nothing without a pending update', async () => {
    registerPwa(true)
    expect(await applyPendingUpdate(false)).toBe(false)
  })
})
