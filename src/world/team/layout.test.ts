import { describe, expect, it } from 'vitest'
import { tilesOf } from '../terrain/tiles'
import { DISTRICT_COLS } from '../layout'
import { BANNERS, layoutTeam, type TeamPlantIn } from './layout'
import { teamWorldPlants } from './plants'

const members = [{ id: 'm-ana', displayName: 'Ana' }, { id: 'm-sam', displayName: 'Sam' }]
const plant = (memberId: string, i: number, at = 1000 + i): TeamPlantIn =>
  ({ memberId, displayName: memberId === 'm-sam' ? 'Sam' : 'Ana', sessionId: `${memberId}-s${i}`, minutes: [15, 25, 50][i % 3], at })
const key = (s: { x: number; z: number }) => `${s.x},${s.z}`

describe('layoutTeam', () => {
  it('gives each member a district with banner colour and name sign, in join order', () => {
    const l = layoutTeam(members, [plant('m-sam', 0), plant('m-ana', 0)])
    expect(l.districts.map((d) => [d.memberId, d.label, d.banner, d.plants])).toEqual([['m-ana', 'Ana', BANNERS[0], 1], ['m-sam', 'Sam', BANNERS[1], 1]])
    expect(l.districts[1].bounds.minX).toBeGreaterThanOrEqual(l.districts[0].bounds.maxX + 1)
    expect(l.districts[0].sign).toEqual({ x: DISTRICT_COLS / 2, z: -0.5 })
  })
  it('puts every plant on a unique tile inside its owner district, never on the banner tile', () => {
    const ps = Array.from({ length: 40 }, (_, i) => plant(i % 3 ? 'm-sam' : 'm-ana', i))
    const l = layoutTeam(members, ps)
    expect(new Set(l.slots.map(key)).size).toBe(40)
    for (const s of l.slots) {
      const d = l.districts.find((x) => x.memberId === s.week)!
      expect(s.id.startsWith(d.memberId)).toBe(true)
      expect(s.x > d.bounds.minX && s.x < d.bounds.maxX && s.z > d.bounds.minZ && s.z < d.bounds.maxZ).toBe(true)
      expect(key(s)).not.toBe(`${d.bounds.minX + 0.5},0.5`)
    }
    expect(layoutTeam(members, [...ps].reverse()).slots.map(key).sort()).toEqual(l.slots.map(key).sort())
  })
  it('never moves existing plants or districts when plants arrive, members join or leave', () => {
    const first = layoutTeam(members, [plant('m-ana', 0), plant('m-sam', 0)])
    const joined = [{ id: 'm-kai', displayName: 'Kai' }, ...members]
    const next = layoutTeam(joined, [plant('m-ana', 0), plant('m-sam', 0), plant('m-ana', 1, 5), plant('m-kai', 0)], first)
    for (const s of first.slots) expect(next.slots.find((x) => x.id === s.id)).toEqual(s)
    expect(next.districts.map((d) => d.memberId)).toEqual(['m-ana', 'm-sam', 'm-kai'])
    const left = layoutTeam([members[1]], [plant('m-sam', 0)], next)
    expect(left.districts.map((d) => [d.memberId, d.bounds.minX, d.banner])).toEqual([['m-sam', next.districts[1].bounds.minX, BANNERS[1]]])
    expect(layoutTeam([members[1], { id: 'm-lee', displayName: 'Lee' }], [], left).districts[0]).toMatchObject({ memberId: 'm-lee', bounds: { minX: 0 } })
  })
  it('handles an empty team and feeds the tile renderer', () => {
    const l = layoutTeam([], [])
    expect([l.slots, l.districts]).toEqual([[], []])
    expect(tilesOf(layoutTeam(members, [])).length).toBeGreaterThan(2 * DISTRICT_COLS)
  })
  it('renders shared plants with the deterministic spec and the shared hue', () => {
    const p = { ...plant('m-sam', 2), hue: 40 }, l = layoutTeam(members, [p])
    const out = teamWorldPlants([p, plant('m-gone', 0)], l.slots, p.at + 1)
    expect(out).toHaveLength(1)
    expect(out[0]).toMatchObject({ id: p.sessionId, kind: 'session', minutes: 50, spec: { species: 'tree', spec: { hue: 40 } }, task: "Sam's plant" })
  })
})
