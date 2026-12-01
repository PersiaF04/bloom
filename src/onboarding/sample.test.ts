import { describe, expect, it } from 'vitest'
import { buildWorld } from '../world/model'
import { sampleSessions } from './sample'

const tiles = (b: { minX: number; maxX: number; minZ: number; maxZ: number }) => (b.maxX - b.minX) * (b.maxZ - b.minZ)
const build = (now: number, sessions = sampleSessions(now), sample = true) => buildWorld({ sessions, attempts: [], names: {}, active: null, now, sample })
// Every day of a week, from just after Monday midnight to late Sunday, so week boundaries cannot split the sample.
const NOWS = [new Date(2026, 10, 30, 0, 5), new Date(2026, 11, 1, 12), new Date(2026, 11, 3, 18), new Date(2026, 11, 6, 23, 55), new Date(2027, 2, 29, 9)].map(Number)

describe('sample garden', () => {
  it.each(NOWS)('is one compact island of mature plants (now=%d)', (now) => {
    const w = build(now)
    expect(w.sample).toBe(true)
    expect(w.plants.length).toBeGreaterThanOrEqual(6)
    expect(w.districts).toHaveLength(1)
    expect(tiles(w.bounds) / w.plants.length).toBeLessThanOrEqual(8) // the old two-week sample was ~20x20 tiles for 6 plants
    expect(w.plants.every((p) => p.growth.stage === 'mature')).toBe(true)
    expect(new Set(w.plants.map((p) => p.spec.species)).size).toBeGreaterThan(1)
  })

  it('is no bigger than a real island with the same plants', () => {
    const now = NOWS[1], s = sampleSessions(now)
    expect(tiles(build(now).bounds)).toBeLessThanOrEqual(tiles(build(now, s.map((x) => ({ ...x, id: x.id.replace('sample', 'real') })), false).bounds))
  })

  it('never lands in the current week, so the first real session gets a fresh small island', () => {
    for (const now of NOWS) expect(sampleSessions(now).every((s) => s.finishedAt < now - 864e5 / 2)).toBe(true)
  })
})
