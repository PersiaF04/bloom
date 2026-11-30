import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadSessions, STORAGE_KEY } from '../storage'
import { useFocus } from './useFocus'

let t = 0
const setup = () => renderHook(() => useFocus({ now: () => t, debug: true, tickMs: 100, seed: () => 7 }))
const advance = (ms: number) => act(() => { t += ms; vi.advanceTimersByTime(ms) })

beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); t = 1000 })
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })

describe('useFocus', () => {
  it('persists exactly one session on completion, even with duplicate ticks', () => {
    const { result } = setup()
    act(() => result.current.start(2))
    advance(1000)
    expect(result.current.state.status).toBe('running')
    advance(1000)
    advance(3000)
    expect(result.current.state.status).toBe('done')
    const saved = loadSessions()
    expect(saved.ok && saved.value).toHaveLength(1)
    expect(result.current.sessions).toHaveLength(1)
    expect(result.current.sessions[0]).toMatchObject({ minutes: 2, startedAt: 1000, finishedAt: 3000, seed: 7 })
  })

  it('loads earned sessions on mount', () => {
    const s = { id: 'a', minutes: 5, startedAt: 1, finishedAt: 2, seed: 3 }
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, sessions: [s] }))
    expect(setup().result.current.sessions).toEqual([s])
  })

  it('never saves an abandoned seedling', () => {
    const { result } = setup()
    act(() => result.current.start(2))
    advance(500)
    act(() => result.current.cancel())
    advance(5000)
    expect(result.current.state.status).toBe('idle')
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  it('exposes write failures', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw Object.assign(new Error('full'), { name: 'QuotaExceededError' })
    })
    const { result } = setup()
    act(() => result.current.start(1))
    advance(1000)
    expect(result.current.error?.error).toBe('quota')
    expect(result.current.sessions).toHaveLength(0)
  })

  it('pauses without losing progress and clears the interval on unmount', () => {
    const { result, unmount } = setup()
    act(() => result.current.start(2))
    advance(1000)
    act(() => result.current.pause())
    advance(10000)
    expect(result.current.state.status).toBe('paused')
    act(() => result.current.resume())
    advance(1000)
    expect(result.current.state.status).toBe('done')
    act(() => result.current.start(2))
    expect(vi.getTimerCount()).toBe(1)
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})
