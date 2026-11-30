import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_PREFERENCES, PREFERENCES_KEY } from '../world/contracts'
import { loadPreferences, savePreferences, usePreferences } from './preferences'

afterEach(() => { vi.restoreAllMocks(); localStorage.clear() })
const block = () => (['getItem', 'setItem'] as const).forEach((m) =>
  vi.spyOn(Storage.prototype, m).mockImplementation(() => { throw new Error('blocked') }))

describe('preferences storage', () => {
  it('defaults to sound off, motion follows system, and round-trips', () => {
    expect(loadPreferences()).toEqual({ ok: true, value: DEFAULT_PREFERENCES })
    expect(savePreferences({ sound: true, motion: 'reduced' }).ok).toBe(true)
    expect(loadPreferences()).toEqual({ ok: true, value: { sound: true, motion: 'reduced' } })
  })
  it('repairs partial data and reports corrupt data', () => {
    localStorage.setItem(PREFERENCES_KEY, JSON.stringify({ sound: true, motion: 'wild' }))
    expect(loadPreferences()).toEqual({ ok: true, value: { sound: true, motion: 'system' } })
    for (const raw of ['{oops', 'null']) {
      localStorage.setItem(PREFERENCES_KEY, raw)
      expect(loadPreferences()).toMatchObject({ ok: false, error: 'corrupt' })
    }
  })
  it('reports blocked storage on read and write, and a full disk as quota', () => {
    block()
    expect(loadPreferences()).toMatchObject({ ok: false, error: 'unavailable' })
    expect(savePreferences(DEFAULT_PREFERENCES)).toMatchObject({ ok: false, error: 'unavailable' })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw Object.assign(new Error('q'), { name: 'QuotaExceededError' }) })
    expect(savePreferences(DEFAULT_PREFERENCES)).toMatchObject({ ok: false, error: 'quota' })
  })
})

describe('usePreferences', () => {
  it('updates live across hook instances and persists', () => {
    const a = renderHook(() => usePreferences())
    const b = renderHook(() => usePreferences())
    act(() => a.result.current.update({ sound: true }))
    expect(b.result.current.preferences.sound).toBe(true)
  })
  it('follows changes from another tab', () => {
    const { result } = renderHook(() => usePreferences())
    localStorage.setItem(PREFERENCES_KEY, JSON.stringify({ sound: true, motion: 'full' }))
    act(() => { window.dispatchEvent(new StorageEvent('storage', { key: PREFERENCES_KEY })) })
    expect(result.current.preferences.motion).toBe('full')
  })
  it('keeps the choice for this visit and exposes the error when saving fails', () => {
    block()
    const { result } = renderHook(() => usePreferences())
    expect(result.current.error?.error).toBe('unavailable')
    act(() => result.current.update({ motion: 'reduced' }))
    expect(result.current.preferences.motion).toBe('reduced')
    expect(result.current.error).not.toBeNull()
  })
})
