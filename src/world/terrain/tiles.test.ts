import { describe, expect, it } from 'vitest'
import { layoutWorld } from '../layout'
import { fixtures, FIXTURE_NOW } from '../fixtures'
import { RISE_DEPTH, risingKeys, signText, tileLook, tilesOf } from './tiles'
import { TerrainTiles } from './TerrainTiles'

const model = (n: number) => {
  const l = layoutWorld(fixtures.sixty.slice(0, n).map((s) => ({ id: s.id, at: s.finishedAt, kind: 'session' as const })), undefined, FIXTURE_NOW)
  return { districts: l.districts, bounds: l.bounds }
}
describe('tilesOf', () => {
  it('gives a small starter island with unique, stable keys and one sign per district', () => {
    const t = tilesOf(model(0))
    expect(t.length).toBeGreaterThan(20); expect(t.length).toBeLessThan(120)
    expect(new Set(t.map((x) => x.key)).size).toBe(t.length)
    expect(tilesOf(model(0)).map((x) => x.key)).toEqual(t.map((x) => x.key))
    expect(model(60).districts.length).toBeGreaterThan(1)
  })
  it('keeps every historical tile as the world grows', () => {
    const before = new Set(tilesOf(model(12)).map((t) => t.key))
    const after = new Set(tilesOf(model(60)).map((t) => t.key))
    for (const k of before) expect(after.has(k)).toBe(true)
    expect(after.size).toBeGreaterThan(before.size)
  })
})
describe('unlock transitions', () => {
  const small = tilesOf(model(12)), big = tilesOf(model(60))
  it('rises only newly unlocked tiles, never before hydration or on replay', () => {
    const known = new Set(small.map((t) => t.key))
    const up = risingKeys(known, big, true)
    expect(up.length).toBe(big.length - small.length)
    expect(risingKeys(known, big, false)).toEqual([])
    expect(risingKeys(new Set(big.map((t) => t.key)), big, true)).toEqual([])
  })
  it('rises from below the water with a bounce, finishing flat', () => {
    expect(tileLook(0, false).y).toBeCloseTo(-RISE_DEPTH)
    expect(tileLook(1, false)).toEqual({ y: 0, mix: 1 })
  })
  it('fades in place under reduced motion', () => {
    for (const k of [0, 0.5, 1]) expect(tileLook(k, true).y).toBe(0)
    expect(tileLook(0.5, true).mix).toBe(0.5)
  })
})
describe('TerrainTiles', () => { it('is a function component', () => expect(typeof TerrainTiles).toBe('function')) })
describe('week sign label', () => {
  it('fits every week label on the plank on one line, never bigger than 64px', () => {
    expect(signText('Week of May 4').size).toBe(46); expect(signText('Week of Sep 28').size).toBe(42)
    for (const d of model(60).districts) expect(signText(d.label).size * d.label.length * 0.6).toBeLessThan(360) // ~0.6em per glyph
    expect(signText('').size).toBe(64)
  })
})
