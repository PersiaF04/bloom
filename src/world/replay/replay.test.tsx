import { act, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { WorldPlant } from '../contracts'
import { REPLAY_MS, replayRange, revealOrder, visibleAt } from './engine'
import { ReplayBar } from './ReplayBar'
import { useReplay } from './useReplay'

const P = (id: string, at: number) => ({ id, at }) as WorldPlant
const plants = [P('c', 300), P('a', 100), P('b', 100)]
const NOW = 1000

describe('engine', () => {
  it('starts empty and ends today', () => {
    const { start, end } = replayRange(plants, NOW)
    expect(visibleAt(plants, start)).toHaveLength(0)
    expect(visibleAt(plants, end)).toHaveLength(3)
    expect(replayRange([], NOW).start).toBeLessThan(NOW)
  })
  it('reveals chronologically with deterministic ties', () => {
    expect(revealOrder(plants).map((p) => p.id)).toEqual(['a', 'b', 'c'])
    expect(visibleAt(plants, 100).map((p) => p.id)).toEqual(['a', 'b'])
  })
})

describe('useReplay', () => {
  beforeEach(() => { vi.useFakeTimers(); localStorage.setItem('bloom:sessions', '[1]') })
  afterEach(() => vi.useRealTimers())
  it('plays, pauses, resumes and finishes at today', () => {
    const { result } = renderHook(() => useReplay(plants, NOW))
    expect(result.current.active).toBe(false)
    act(() => result.current.play())
    act(() => { vi.advanceTimersByTime(REPLAY_MS / 2) })
    const mid = result.current.clock
    expect(mid).toBeGreaterThan(result.current.start)
    act(() => result.current.pause())
    act(() => { vi.advanceTimersByTime(2000) })
    expect(result.current.clock).toBe(mid)
    act(() => result.current.play())
    act(() => { vi.advanceTimersByTime(REPLAY_MS) })
    expect(result.current.clock).toBe(NOW)
    expect(result.current.playing).toBe(false)
  })
  it('exit returns to today, stops timers and leaves storage untouched', () => {
    const cancel = vi.spyOn(globalThis, 'cancelAnimationFrame')
    const { result, unmount } = renderHook(() => useReplay(plants, NOW))
    act(() => result.current.play())
    act(() => result.current.exit())
    expect(result.current).toMatchObject({ active: false, playing: false, clock: NOW })
    expect(cancel).toHaveBeenCalled()
    unmount()
    expect(localStorage.getItem('bloom:sessions')).toBe('[1]')
  })
})

describe('useReplay render budget', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())
  it('does not setState per frame over a full replay', () => {
    let renders = 0
    const { result } = renderHook(() => { renders++; return useReplay(plants, NOW) })
    const base = renders
    act(() => result.current.play())
    act(() => { vi.advanceTimersByTime(REPLAY_MS + 500) }) // ~770 frames at 16 ms
    expect(result.current.clock).toBe(NOW)
    expect(result.current.playing).toBe(false)
    expect(result.current.clockRef.current).toBe(NOW)
    // <= ~10 Hz throttle + 3 reveals + play + end, far below one render per frame
    expect(renders - base).toBeLessThanOrEqual(REPLAY_MS / 100 + 10)
    expect(renders - base).toBeLessThan(200)
  })
})

describe('ReplayBar', () => {
  const state = (over = {}) => ({ active: true, playing: false, clock: 500, start: 0, end: 1000,
    play: vi.fn(), pause: vi.fn(), seek: vi.fn(), exit: vi.fn(), ...over })
  it('scrubs with the keyboard-driven range and toggles play', () => {
    const r = state()
    render(<ReplayBar replay={r} />)
    fireEvent.change(screen.getByRole('slider'), { target: { value: '250' } })
    expect(r.seek).toHaveBeenCalledWith(250)
    fireEvent.click(screen.getByText('Play'))
    expect(r.play).toHaveBeenCalled()
  })
  it('disables everything while recording', () => {
    render(<ReplayBar replay={state()} disabled />)
    expect(screen.getByRole('slider')).toBeDisabled()
    expect(screen.getByText('Play')).toBeDisabled()
  })
})
