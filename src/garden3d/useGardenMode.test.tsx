import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { savePreferences } from '../settings/preferences'
import { MODE_KEY } from './policy'
import { useGardenMode } from './useGardenMode'

let listeners: Array<(e: { matches: boolean }) => void> = []
let matches = false

beforeEach(() => {
  listeners = []; matches = false
  vi.stubGlobal('matchMedia', () => ({
    get matches() { return matches },
    addEventListener: (_: string, f: never) => listeners.push(f),
    removeEventListener: (_: string, f: never) => { listeners = listeners.filter((l) => l !== f) },
  }))
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ getExtension: () => null } as never)
})
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); localStorage.clear() })

describe('useGardenMode', () => {
  it('defaults to 3D and remembers a 2D choice across reloads', () => {
    const a = renderHook(() => useGardenMode())
    expect(a.result.current.mode).toBe('3d')
    act(() => a.result.current.setPreferred('2d'))
    expect(a.result.current).toMatchObject({ mode: '2d', reason: 'user' })
    a.unmount()
    expect(renderHook(() => useGardenMode()).result.current.mode).toBe('2d')
  })
  it('reloads a saved 3D preference', () => {
    localStorage.setItem(MODE_KEY, '3d')
    expect(renderHook(() => useGardenMode()).result.current.mode).toBe('3d')
  })
  it('keeps working when storage is unavailable', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    const { result } = renderHook(() => useGardenMode())
    expect(result.current.mode).toBe('3d')
    act(() => result.current.setPreferred('2d'))
    expect(result.current.mode).toBe('2d')
  })
  it('keeps calm 3D live when the OS reduced-motion setting changes', () => {
    localStorage.setItem(MODE_KEY, '3d')
    const { result } = renderHook(() => useGardenMode())
    act(() => listeners.forEach((l) => l({ matches: true })))
    expect(result.current).toMatchObject({ mode: '3d', reason: null, reducedMotion: true })
  })
  it('lets a saved override beat the system, live', () => {
    matches = true
    const { result } = renderHook(() => useGardenMode())
    expect(result.current).toMatchObject({ mode: '3d', reducedMotion: true })
    act(() => { savePreferences({ sound: false, motion: 'full' }) })
    expect(result.current.reducedMotion).toBe(false)
  })
  it('exposes a failed save of the view choice', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    const { result } = renderHook(() => useGardenMode())
    expect(result.current.storageError).toBeNull()
    act(() => result.current.setPreferred('2d'))
    expect(result.current.storageError?.error).toBe('unavailable')
  })
  it('forces 2D when WebGL is unavailable', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    expect(renderHook(() => useGardenMode()).result.current.reason).toBe('no-webgl')
  })
  it('forces 2D on low-end hardware', () => {
    vi.spyOn(navigator, 'hardwareConcurrency', 'get').mockReturnValue(2)
    expect(renderHook(() => useGardenMode()).result.current.reason).toBe('low-end')
  })
  it('removes its listener on unmount', () => {
    renderHook(() => useGardenMode()).unmount()
    expect(listeners).toHaveLength(0)
  })
})
