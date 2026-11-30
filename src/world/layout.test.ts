import { describe, expect, it } from 'vitest'
import { RING_EVERY, type LayoutItem } from './contracts'
import { fixtures, FIXTURE_NOW, worldAttempts } from './fixtures'
import { DISTRICT_COLS, layoutWorld, weekKey } from './layout'

const items = (n: number): LayoutItem[] => fixtures.large.slice(0, n).map((s) => ({ id: s.id, at: s.startedAt, kind: 'session' }))
const key = (s: { x: number; z: number }) => `${s.x},${s.z}`

describe('layoutWorld', () => {
  it('lays out 500 plants on unique tiles, inside district bounds, never on the live tile', () => {
    const l = layoutWorld(items(500), undefined, FIXTURE_NOW)
    expect(l.slots).toHaveLength(500)
    expect(new Set(l.slots.map(key)).size).toBe(500)
    expect(l.slots.map(key)).not.toContain(key(l.liveSlot))
    for (const s of l.slots) {
      const d = l.districts.find((x) => x.week === s.week)!
      expect(s.x).toBeGreaterThan(d.bounds.minX); expect(s.x).toBeLessThan(d.bounds.maxX)
      expect(s.z).toBeGreaterThan(d.bounds.minZ); expect(s.z).toBeLessThan(d.bounds.maxZ)
    }
    expect(l.districts.reduce((n, d) => n + d.plants, 0)).toBe(500)
    expect(layoutWorld(items(500), undefined, FIXTURE_NOW)).toEqual(l)
    expect(l.slots[0]).toMatchObject({ id: 'w-1', x: 0.5, z: 0.5 }) // the first plant takes the island's centre tile
  })
  it('is independent of input order', () => {
    const a = items(120), b = [...a].reverse()
    expect(layoutWorld(b, undefined, FIXTURE_NOW).slots.map((s) => [s.id, s.x, s.z])).toEqual(
      layoutWorld(a, undefined, FIXTURE_NOW).slots.map((s) => [s.id, s.x, s.z]))
  })
  it('keeps existing slots stable across append and reload', () => {
    const first = layoutWorld(items(60), undefined, FIXTURE_NOW)
    const next = layoutWorld(items(70), first, FIXTURE_NOW)
    expect(next.slots.slice(0, 60)).toEqual(first.slots)
    expect(layoutWorld(items(70), JSON.parse(JSON.stringify(next)), FIXTURE_NOW)).toEqual(next)
    const late: LayoutItem = { id: 'late', at: FIXTURE_NOW + 14 * 864e5, kind: 'session' }
    const grown = layoutWorld([...items(70), late], next, FIXTURE_NOW)
    expect(grown.slots.slice(0, 70)).toEqual(next.slots)
    expect(grown.districts.slice(0, -1).map((d) => d.bounds)).toEqual(next.districts.map((d) => d.bounds))
    const nb = grown.districts[grown.districts.length - 1].bounds // home moves to the newest district
    expect(grown.home.x).toBeGreaterThan(nb.minX); expect(grown.home.x).toBeLessThan(nb.maxX)
    expect(grown.home.z).toBeGreaterThan(nb.minZ); expect(grown.home.z).toBeLessThan(nb.maxZ)
    expect(grown.home).not.toEqual(next.home)
  })
  it('splits weeks on the local Monday boundary', () => {
    const mon = new Date(2026, 10, 30, 0, 0, 0).getTime()
    expect(weekKey(mon)).toBe('2026-11-30'); expect(weekKey(mon - 1)).toBe('2026-11-23')
    const l = layoutWorld([{ id: 'a', at: mon - 1, kind: 'session' }, { id: 'b', at: mon, kind: 'session' }], undefined, mon)
    expect(l.districts.map((d) => d.label)).toEqual(['Week of Nov 23', 'Week of Nov 30'])
    expect(l.districts[1].bounds.minX).toBeGreaterThan(l.districts[0].bounds.maxX)
    expect(l.home.x).toBeGreaterThan(l.districts[1].bounds.minX)
  })
  it('unlocks a ring per 12 completed sessions or new week, ignoring attempts', () => {
    const wk = (n: number) => items(n).filter((i) => weekKey(i.at) === weekKey(fixtures.large[0].startedAt)).slice(0, n)
    expect(layoutWorld(wk(RING_EVERY - 1)).rings).toBe(1)
    expect(layoutWorld(wk(RING_EVERY)).rings).toBe(2)
    const att = worldAttempts(30).map((a): LayoutItem => ({ id: a.id, at: a.startedAt, kind: 'attempt' }))
    expect(layoutWorld(att, undefined, FIXTURE_NOW).slots).toHaveLength(3)
    expect(layoutWorld(att.slice(0, 1), undefined, FIXTURE_NOW).rings).toBe(1)
    const two = layoutWorld([...wk(1), { id: 'n', at: FIXTURE_NOW, kind: 'session' }], undefined, FIXTURE_NOW)
    expect(two.rings).toBe(2); expect(two.bounds.maxX - two.bounds.minX).toBeGreaterThan(2 * DISTRICT_COLS)
  })
  it('handles an empty world with a home and live slot', () => {
    const l = layoutWorld([], undefined, FIXTURE_NOW)
    expect(l.slots).toEqual([]); expect(l.districts).toHaveLength(1); expect(l.liveSlot.week).toBe('2026-11-30')
  })
  const aspect = (b: { minX: number; maxX: number; minZ: number; maxZ: number }) =>
    Math.max(b.maxX - b.minX, b.maxZ - b.minZ) / Math.min(b.maxX - b.minX, b.maxZ - b.minZ)
  it('keeps the island compact and roughly square as sessions accumulate', () => {
    let prev: ReturnType<typeof layoutWorld> | undefined
    for (let n = 0; n <= 500; n += 7) {
      const l = layoutWorld(items(n), prev, FIXTURE_NOW); prev = l
      expect(aspect(l.bounds), `${n} plants`).toBeLessThanOrEqual(1.5)
      const side = Math.max(...l.districts.map((d) => d.bounds.maxX)) - Math.min(...l.districts.map((d) => d.bounds.minX))
      expect(side, `${n} plants`).toBeLessThanOrEqual(8 + 3 * Math.sqrt(n)) // planted area grows like a square, not a strip
    }
  })
  it('grows the first week outward from the centre tile', () => {
    const l = layoutWorld(items(9).map((i) => ({ ...i, at: FIXTURE_NOW })), undefined, FIXTURE_NOW)
    for (const s of l.slots) { expect(Math.abs(s.x - 0.5)).toBeLessThanOrEqual(1); expect(Math.abs(s.z - 0.5)).toBeLessThanOrEqual(1) }
    expect(l.districts).toHaveLength(1); expect(l.liveSlot).toMatchObject({ x: 2.5, z: -0.5 }) // next shell
  })
  it('drops the sample garden\'s weeks once a real first session lands, leaving one small square island', () => {
    const sample = layoutWorld(items(6).map((i) => ({ ...i, id: `sample-${i.id}` })), undefined, FIXTURE_NOW)
    const live = layoutWorld([], sample, FIXTURE_NOW)
    const done = layoutWorld([{ id: 'real', at: FIXTURE_NOW, kind: 'session' }], live, FIXTURE_NOW)
    expect(done.districts.map((d) => d.week)).toEqual(['2026-11-30'])
    expect(done.slots[0]).toMatchObject({ x: 0.5, z: 0.5 }); expect(aspect(done.bounds)).toBe(1)
    expect(done.bounds.maxX - done.bounds.minX).toBeLessThanOrEqual(8)
  })
})
