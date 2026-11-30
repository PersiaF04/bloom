import { renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { easeBounce, growScale, newlyCompleted, swayAngle } from './motion'
import { usePlantMotion, type PlantFrame } from './usePlantMotion'

describe('pure motion', () => {
  it('animates nothing on initial hydration, only a new id afterwards', () => {
    expect(newlyCompleted(new Set(), ['a', 'b'], false)).toEqual([])
    expect(newlyCompleted(new Set(['a', 'b']), ['a', 'b', 'c'], true)).toEqual(['c'])
    expect(newlyCompleted(new Set(['a', 'b']), ['a', 'b'], true)).toEqual([])
  })
  it('keeps the bounce bounded and lands on final scale 1', () => {
    for (let k = 0; k < 1; k += 0.01) {
      const s = growScale(k)
      s.forEach((v) => { expect(v).toBeGreaterThan(0); expect(v).toBeLessThan(1.5) })
      expect(easeBounce(k)).toBeLessThan(1.2)
    }
    expect(growScale(1)).toEqual([1, 1, 1])
    expect(growScale(0.3, true)).toEqual([1, 1, 1])
  })
  it('freezes sway under reduced motion', () => {
    expect(swayAngle(3, 1, true)).toBe(0)
    expect(Math.abs(swayAngle(3, 1, false))).toBeLessThanOrEqual(0.035)
  })
})

describe('usePlantMotion', () => {
  let cbs: Array<(t: number) => void> = []
  let cancelled = 0
  beforeEach(() => {
    cbs = []; cancelled = 0
    vi.stubGlobal('requestAnimationFrame', (f: (t: number) => void) => cbs.push(f))
    vi.stubGlobal('cancelAnimationFrame', () => { cancelled++ })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('does not grow stored plants, grows a new one, then settles at 1', () => {
    const frames: Array<ReadonlyMap<string, PlantFrame>> = []
    const { rerender } = renderHook(({ ids, h }) => usePlantMotion(ids, h, false, (f) => frames.push(f)), {
      initialProps: { ids: ['a'], h: false },
    })
    const start = performance.now()
    cbs.shift()!(start)
    expect(frames.at(-1)!.get('a')!.scale).toEqual([1, 1, 1])
    rerender({ ids: ['a'], h: true })
    rerender({ ids: ['a', 'b'], h: true })
    cbs.splice(0).forEach((f) => f(performance.now()))
    const last = frames.at(-1)!
    expect(last.get('a')!.scale).toEqual([1, 1, 1])
    expect(last.get('b')!.scale).not.toEqual([1, 1, 1])
    cbs.splice(0).forEach((f) => f(performance.now() + 5000))
    expect(frames.at(-1)!.get('b')!.scale).toEqual([1, 1, 1])
  })
  it('freezes under reduced motion and cancels frames on unmount', () => {
    const frames: Array<ReadonlyMap<string, PlantFrame>> = []
    const r = renderHook(() => usePlantMotion(['a'], true, true, (f) => frames.push(f)))
    expect(cbs).toHaveLength(0)
    expect(frames.at(-1)!.get('a')).toEqual({ sway: 0, scale: [1, 1, 1] })
    const m = renderHook(() => usePlantMotion(['a'], true, false, () => {}))
    m.unmount()
    expect(cancelled).toBe(1)
    r.unmount()
  })
})
