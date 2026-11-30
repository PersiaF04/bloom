import { describe, expect, it } from 'vitest'
import type { Session } from '../contracts'
import { attemptGrowth, liveGrowth, liveProgress, matureAfterMs, pastAttempts, pastSessions, sessionGrowth, sizeJitter, stageAt } from './growth'

const DAY = 864e5
const mk = (id: string, minutes: number, finishedAt = 0): Session => ({ id, minutes, startedAt: finishedAt - minutes * 6e4, finishedAt, seed: 1 })

describe('session growth', () => {
  it('is deterministic for the same session and clock', () => {
    const s = mk('a', 25)
    expect(sessionGrowth(s, DAY)).toEqual(sessionGrowth(s, DAY))
  })
  it('moves seedling -> young -> mature at the time boundaries', () => {
    const s = mk('a', 25), m = matureAfterMs(25)
    expect(sessionGrowth(s, 0).stage).toBe('seedling')
    expect(sessionGrowth(s, m / 3 - 1).stage).toBe('seedling')
    expect(sessionGrowth(s, m / 3).stage).toBe('young')
    expect(sessionGrowth(s, m - 1).stage).toBe('young')
    expect(sessionGrowth(s, m).stage).toBe('mature')
    expect(stageAt(2)).toBe('mature')
  })
  it('grows monotonically and longer sessions mature later', () => {
    const s = mk('a', 25)
    expect(sessionGrowth(s, 2 * DAY).scale).toBeGreaterThan(sessionGrowth(s, DAY / 2).scale)
    expect(matureAfterMs(50)).toBeGreaterThan(matureAfterMs(15))
    expect(sessionGrowth(mk('a', 50), DAY).progress).toBeLessThan(sessionGrowth(mk('a', 15), DAY).progress)
  })
  it('clamps a clock before the finish and keeps jitter in range', () => {
    expect(sessionGrowth(mk('a', 25, 5 * DAY), 0).progress).toBe(0)
    for (const id of ['a', 'b', 'w-9', 'zzz']) {
      expect(sizeJitter(id)).toBeGreaterThanOrEqual(0.94)
      expect(sizeJitter(id)).toBeLessThanOrEqual(1.06)
    }
  })
  it('excludes future sessions and attempts', () => {
    const list = [mk('p', 25, 100), mk('f', 25, 200)]
    expect(pastSessions(list, 150).map((s) => s.id)).toEqual(['p'])
    expect(pastSessions(list, 200)).toHaveLength(2)
    const a = { id: 'x', plannedMinutes: 25, startedAt: 0, abandonedAt: 300, seed: 1 }
    expect(attemptGrowth(a, 299)).toBeNull()
    expect(pastAttempts([a], 299)).toEqual([])
  })
})

describe('abandoned stems', () => {
  it('are wilted, never mature, and smaller than a mature plant', () => {
    const a = { id: 'x', plannedMinutes: 50, startedAt: 0, abandonedAt: 10, seed: 1 }
    const g = attemptGrowth(a, 100 * DAY)!
    expect(g.stage).toBe('wilted')
    expect(g.scale).toBeLessThan(sessionGrowth(mk('s', 15), 9 * DAY).scale)
  })
})

describe('live growth', () => {
  it('uses phase duration, so a 1-minute debug session spans all stages', () => {
    expect(liveProgress(30_000, 60_000)).toBe(0.5)
    expect(liveProgress(30_000, 0)).toBe(0)
    expect(liveProgress(9e9, 60_000)).toBe(1)
    expect(liveGrowth(liveProgress(0, 6e4)).stage).toBe('seed')
    expect(liveGrowth(liveProgress(15_000, 6e4)).stage).toBe('seedling')
    expect(liveGrowth(liveProgress(45_000, 6e4)).stage).toBe('young')
    expect(liveGrowth(liveProgress(6e4, 6e4))).toMatchObject({ stage: 'mature', scale: 1 })
  })
  it('scale rises with progress and clamps bad input', () => {
    expect(liveGrowth(0.8).scale).toBeGreaterThan(liveGrowth(0.2).scale)
    expect(liveGrowth(NaN).progress).toBe(0)
    expect(liveGrowth(5).progress).toBe(1)
  })
})
