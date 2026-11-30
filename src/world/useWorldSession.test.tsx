import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AudioEngine, Sfx } from '../audio/engine'
import { loadTaskNames } from '../focus/taskMetadata'
import { loadAttempts } from '../history/attemptStore'
import { loadSessions } from '../storage'
import { PREFERENCES_KEY } from './contracts'
import { useWorldSession } from './useWorldSession'

let t = 0
const played: Sfx[] = []
const audio: AudioEngine = { enabled: true, enable: async () => {}, disable: () => {}, play: (s) => { played.push(s) }, dispose: () => {} }
let task = ''
const setup = (remount?: () => void) => renderHook(() => useWorldSession({ now: () => t, debug: true, tickMs: 100, seed: () => 7, audio, task: () => task, remount }))
const advance = (ms: number) => act(() => { t += ms; vi.advanceTimersByTime(ms) })
beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); localStorage.setItem(PREFERENCES_KEY, JSON.stringify({ sound: true, motion: 'system' })); t = 1_000_000; played.length = 0; task = '' })
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })

describe('useWorldSession', () => {
  it('shows a labelled sample world until the first session starts', () => {
    const { result } = setup()
    expect(result.current.model.sample).toBe(true)
    expect(result.current.model.plants.length).toBeGreaterThan(0)
    expect(result.current.model.progression.xp).toBe(0)
    act(() => result.current.start(2))
    expect(result.current.model.sample).toBe(false)
    expect(result.current.model.active).not.toBeNull()
  })
  it('start -> finish plants one earned plant on the same tile, with its task name and one bloom sound', async () => {
    const { result } = setup()
    task = 'Write report'
    act(() => result.current.start(2))
    const tile = result.current.model.active!.slot
    advance(1000)
    expect(result.current.model.active!.progress).toBeGreaterThan(0.3)
    expect(result.current.model.active!.slot).toEqual(tile)
    advance(2000)
    const m = result.current.model.plants
    expect(m).toHaveLength(1)
    expect(m[0].kind).toBe('session')
    expect(m[0].slot.x).toBe(tile.x)
    expect(m[0].slot.z).toBe(tile.z)
    expect(m[0].task).toBe('Write report')
    advance(2000)
    expect(played.filter((s) => s === 'bloom')).toHaveLength(1)
    const names = loadTaskNames()
    expect(names.ok && Object.values(names.value)).toEqual(['Write report'])
    expect(loadSessions().ok).toBe(true)
  })
  it('give up wilts in place, saves an attempt and never a session', () => {
    const { result } = setup()
    task = 'Read'
    act(() => result.current.start(2))
    advance(500)
    act(() => result.current.giveUp())
    expect(result.current.model.active).toBeNull()
    expect(result.current.model.plants.map((p) => p.kind)).toEqual(['attempt'])
    expect(result.current.model.plants[0].growth.stage).toBe('wilted')
    const s = loadSessions()
    expect(s.ok && s.value).toHaveLength(0)
    const a = loadAttempts()
    expect(a.ok && a.value).toHaveLength(1)
    expect(played).not.toContain('bloom')
  })
  it('catches up the clock when the tab becomes visible again', () => {
    const { result } = setup()
    act(() => result.current.start(2))
    act(() => { t += 1500; document.dispatchEvent(new Event('visibilitychange')) }) // timers throttled while hidden
    expect(result.current.model.active!.progress).toBeCloseTo(0.75, 1)
  })
  it('selection is stable and a list pick requests camera focus', () => {
    const { result } = setup()
    const focus = vi.fn()
    ;(result.current.handle as { current: unknown }).current = { focus }
    const id = result.current.model.plants[0].id
    act(() => result.current.selection.select(id, 'list'))
    expect(result.current.selection).toMatchObject({ selectedId: id, source: 'list' })
    expect(focus).toHaveBeenCalledOnce()
    act(() => result.current.selection.select(null))
    expect(result.current.selection.selectedId).toBeNull()
  })
  it('refresh re-reads stored data through the remount callback', () => {
    const remount = vi.fn()
    const { result } = setup(remount)
    act(() => result.current.refresh())
    expect(remount).toHaveBeenCalledOnce()
  })
})
