import { describe, expect, it } from 'vitest'
import type { Session } from '../contracts'
import { computeStats } from './stats'
import { demoSessions, withoutDemo } from './samples'

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m, d, h).getTime()
const mk = (t: number, minutes = 25): Session => ({ id: String(t), minutes, startedAt: t, finishedAt: t, seed: 1 })

describe('computeStats', () => {
  const now = at(2026, 5, 10, 15)
  it('handles empty', () => expect(computeStats([], now)).toEqual({ count: 0, totalMinutes: 0, streak: 0 }))
  it('counts duplicate days once', () => {
    const s = [mk(at(2026, 5, 10, 8)), mk(at(2026, 5, 10, 20), 10)]
    expect(computeStats(s, now)).toEqual({ count: 2, totalMinutes: 35, streak: 1 })
  })
  it('keeps streak when latest was yesterday', () => {
    expect(computeStats([mk(at(2026, 5, 9)), mk(at(2026, 5, 8))], now).streak).toBe(2)
  })
  it('expires after a missed day', () => {
    expect(computeStats([mk(at(2026, 5, 8)), mk(at(2026, 5, 7))], now).streak).toBe(0)
  })
  it('stops at a gap', () => {
    expect(computeStats([mk(at(2026, 5, 10)), mk(at(2026, 5, 8))], now).streak).toBe(1)
  })
  it('spans month boundary', () => {
    const s = [mk(at(2026, 4, 30)), mk(at(2026, 4, 31)), mk(at(2026, 5, 1))]
    expect(computeStats(s, at(2026, 5, 2)).streak).toBe(3)
  })
  it('excludes demo sessions from earned stats', () => {
    const real = [mk(at(2026, 5, 10))]
    expect(computeStats(withoutDemo([...demoSessions, ...real]), now)).toEqual({ count: 1, totalMinutes: 25, streak: 1 })
  })
})
