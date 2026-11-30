import { afterEach, describe, expect, it, vi } from 'vitest'
import { decideMode, detectWebgl, MODE_KEY, readStoredMode, reasonText, writeStoredMode } from './policy'

const ok = { reducedMotion: false, webgl: true }
afterEach(() => { vi.restoreAllMocks(); localStorage.clear() })

describe('decideMode', () => {
  it('uses 3D when capable', () => expect(decideMode(ok)).toEqual({ mode: '3d', reason: null }))
  it('keeps calm 3D for reduced motion', () => expect(decideMode({ ...ok, reducedMotion: true, stored: '3d' })).toEqual({ mode: '3d', reason: null }))
  it.each([[{ webgl: false }, 'no-webgl'], [{ hardwareConcurrency: 2 }, 'low-end'], [{ stored: '2d' as const }, 'user']])('reduced motion keeps fallback %o', (o, reason) => expect(decideMode({ ...ok, reducedMotion: true, ...o }).reason).toBe(reason))
  it('forces 2D without WebGL', () =>
    expect(decideMode({ ...ok, webgl: false, stored: '3d' })).toEqual({ mode: '2d', reason: 'no-webgl' }))
  it.each([[{ hardwareConcurrency: 2 }], [{ deviceMemory: 2 }], [{ hardwareConcurrency: 1 }]])('forces 2D when low-end %o', (hw) =>
    expect(decideMode({ ...ok, ...hw, stored: '3d' })).toEqual({ mode: '2d', reason: 'low-end' }))
  it('treats missing hardware hints as capable', () =>
    expect(decideMode({ ...ok, hardwareConcurrency: undefined, deviceMemory: undefined, stored: '3d' }).mode).toBe('3d'))
  it('honours a stored 2D choice', () => expect(decideMode({ ...ok, stored: '2d' })).toEqual({ mode: '2d', reason: 'user' }))
  it('explains every reason in plain words', () => {
    for (const r of ['reduced-motion', 'no-webgl', 'low-end', 'user'] as const) expect(reasonText(r)).toMatch(/2D/)
    expect(reasonText(null)).toBeNull()
  })
})

describe('storage', () => {
  it('round-trips the preference', () => {
    expect(writeStoredMode('3d')).toBe(true)
    expect(readStoredMode()).toBe('3d')
  })
  it('ignores corrupt values', () => {
    localStorage.setItem(MODE_KEY, '{oops')
    expect(readStoredMode()).toBeNull()
  })
  it('survives blocked storage', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    expect(readStoredMode()).toBeNull()
    expect(writeStoredMode('2d')).toBe(false)
  })
})

describe('detectWebgl', () => {
  it('is false when no context exists', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    expect(detectWebgl()).toBe(false)
  })
  it('is false when probing throws', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => { throw new Error('x') })
    expect(detectWebgl()).toBe(false)
  })
  it('releases the probe context', () => {
    const lose = vi.fn()
    const gl = { getExtension: () => ({ loseContext: lose }) }
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(gl as never)
    expect(detectWebgl()).toBe(true)
    expect(lose).toHaveBeenCalledOnce()
  })
})
