import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CLOCK_TICK_MS, localHour, useLocalHour } from './clock'
import { MAX_CLOUDS, MAX_GRASS, cloudLayout, drift, grassLayout, sway, waveY } from './geometry'

const b = { minX: -6, maxX: 6, minZ: -6, maxZ: 6 }

describe('clock', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())
  it('reads fractional local hour', () => expect(localHour(new Date(2026, 0, 1, 18, 30))).toBe(18.5))
  it('refreshes across day to night and on tab return', () => {
    let d = new Date(2026, 0, 1, 16, 59)
    const { result } = renderHook(() => useLocalHour(() => d))
    expect(Math.floor(result.current)).toBe(16)
    d = new Date(2026, 0, 1, 20, 1)
    act(() => { vi.advanceTimersByTime(CLOCK_TICK_MS) })
    expect(Math.floor(result.current)).toBe(20)
    d = new Date(2026, 0, 2, 7, 0)
    act(() => { document.dispatchEvent(new Event('visibilitychange')) })
    expect(result.current).toBe(7)
  })
})

describe('geometry', () => {
  it('is deterministic', () => {
    expect(cloudLayout(b)).toEqual(cloudLayout(b))
    expect(grassLayout(b)).toEqual(grassLayout(b))
  })
  it('bounds resource counts', () => {
    expect(cloudLayout(b, 999)).toHaveLength(MAX_CLOUDS)
    expect(grassLayout(b, 99999)).toHaveLength(MAX_GRASS)
  })
  it('keeps grass inside the plot', () => {
    for (const g of grassLayout(b)) { expect(g.x).toBeGreaterThanOrEqual(b.minX); expect(g.z).toBeLessThanOrEqual(b.maxZ) }
  })
  it('moves with time and wraps clouds in span', () => {
    const [c] = cloudLayout(b)
    expect(waveY(1, 1, 0)).not.toBe(waveY(1, 1, 2))
    expect(drift(c, 0, 40)).not.toBe(drift(c, 50, 40))
    expect(Math.abs(drift(c, 1e5, 40))).toBeLessThanOrEqual(20)
  })
  it('reduced motion frames are static: time 0 is identical every frame', () => {
    const [c] = cloudLayout(b), [g] = grassLayout(b)
    expect(drift(c, 0, 40)).toBe(drift(c, 0, 40))
    expect(waveY(2, 3, 0)).toBe(waveY(2, 3, 0))
    expect(sway({ ...g, phase: 0 }, 0)).toBe(0)
  })
})
