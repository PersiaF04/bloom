import { describe, expect, it } from 'vitest'
import { ABANDONED_KEY } from './contracts'
import { fixtureAbandoned, fixturePlacements, fixtureSessions } from './fixtures'
import { STORAGE_KEY } from '../storage'

describe('wave-2 fixtures', () => {
  it('gives every session exactly one stable placement and pin', () => {
    expect(fixturePlacements.map((p) => p.sessionId)).toEqual(fixtureSessions.map((s) => s.id))
    expect(new Set(fixturePlacements.map((p) => p.pin)).size).toBe(fixtureSessions.length)
  })
  it('stores abandoned attempts apart from sessions', () => {
    expect(ABANDONED_KEY).not.toBe(STORAGE_KEY)
    expect(fixtureSessions.some((s) => s.id === fixtureAbandoned.id)).toBe(false)
  })
})
