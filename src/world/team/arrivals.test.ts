import { describe, expect, it } from 'vitest'
import { arrivalText, detectArrivals } from './arrivals'

const p = (sessionId: string, memberId: string, at: number, minutes = 50) => ({ sessionId, memberId, displayName: memberId === 'me' ? 'You' : 'Sam', minutes, at })

describe('detectArrivals', () => {
  it('primes on first load without toasting history', () => {
    const r = detectArrivals(null, [p('a', 'sam', 1), p('b', 'sam', 2)], 'me')
    expect([r.arrivals, [...r.seen]]).toEqual([[], ['a', 'b']])
  })
  it('returns only new teammate plants, oldest first, and skips your own', () => {
    const seen = detectArrivals(null, [p('a', 'sam', 1)], 'me').seen
    const r = detectArrivals(seen, [p('a', 'sam', 1), p('c', 'sam', 9), p('mine', 'me', 5), p('b', 'sam', 3)], 'me')
    expect(r.arrivals.map((x) => x.sessionId)).toEqual(['b', 'c'])
    expect(detectArrivals(r.seen, [p('a', 'sam', 1), p('b', 'sam', 3)], 'me').arrivals).toEqual([])
  })
  it('keeps plants seen even if a poll briefly omits them', () => {
    const seen = detectArrivals(null, [p('a', 'sam', 1)], 'me').seen
    const gap = detectArrivals(seen, [], 'me').seen
    expect(detectArrivals(gap, [p('a', 'sam', 1)], 'me').arrivals).toEqual([])
  })
  it('writes plain toast copy', () => {
    expect(arrivalText(p('a', 'sam', 1))).toBe('Sam grew a tree, 50 min')
    expect(arrivalText(p('a', 'sam', 1, 15))).toBe('Sam grew a flower, 15 min')
  })
})
