import { describe, expect, it } from 'vitest'
import type { Session } from '../contracts'
import { ISLAND_RADIUS, placeSessions } from './placement'

const mk = (id: string, n: number): Session => ({ id, minutes: 25, startedAt: n * 1000, finishedAt: n * 1000 + 1, seed: n })

describe('placeSessions', () => {
  it('numbers pins from 1 oldest first, inside the island', () => {
    const p = placeSessions([mk('b', 2), mk('a', 1)], [])
    expect(p.map((x) => [x.sessionId, x.pin])).toEqual([['a', 1], ['b', 2]])
    for (const s of p) expect(Math.hypot(s.x, s.z)).toBeLessThanOrEqual(ISLAND_RADIUS)
  })
  it('never moves existing plants when sessions append', () => {
    const first = placeSessions([mk('a', 1), mk('b', 2)], [])
    const next = placeSessions([mk('a', 1), mk('b', 2), mk('c', 3), mk('d', 4)], first)
    expect(next.slice(0, 2)).toEqual(first)
    expect(next.map((x) => x.pin)).toEqual([1, 2, 3, 4])
  })
  it('is stable when run again and gives distinct slots', () => {
    const all = [1, 2, 3, 4, 5, 6].map((n) => mk(`s${n}`, n))
    const once = placeSessions(all, [])
    expect(placeSessions(all, once)).toEqual(once)
    expect(new Set(once.map((p) => `${p.x},${p.z}`)).size).toBe(6)
  })
  it('does not reuse the pin of a removed session', () => {
    const p = placeSessions([mk('a', 1), mk('b', 2)], [])
    const after = placeSessions([mk('b', 2), mk('c', 3)], p)
    expect(after.map((x) => [x.sessionId, x.pin])).toEqual([['b', 2], ['c', 3]])
  })
})
