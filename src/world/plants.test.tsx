import { describe, expect, it } from 'vitest'
import { ownedGroups, pickOwner } from '../garden3d/InstancedPlants'
import { buildInstances } from '../garden3d/instances'
import { GROW_MS } from '../garden3d/motion'
import { plant3dSpec } from '../garden3d/spec'
import type { ActiveFocus, PlantKind, Slot, WorldPlant } from './contracts'
import { FIXTURE_NOW, worldSessions } from './fixtures'
import { liveGrowth, sessionGrowth, WILTED_SCALE } from './growth'
import { layerInput, markEntries, newMotion, stepFrames, type Pos } from './plants'

const slot = (i: number): Slot => ({ id: `t${i}`, x: i + 0.5, z: 0.5, rotation: i / 10, week: '2026-11-23' })
const plant = (i: number, kind: PlantKind = 'session', id = `w-${i + 1}`): WorldPlant => {
  const s = { ...worldSessions(4)[i % 4], id }
  const growth = kind === 'attempt' ? { stage: 'wilted' as const, progress: 0, scale: WILTED_SCALE } : sessionGrowth(s, FIXTURE_NOW)
  return { id, kind, spec: plant3dSpec(s), slot: slot(i), growth, at: s.finishedAt, minutes: s.minutes, task: 'Task' }
}
const active = (progress: number, sl = slot(9)): ActiveFocus => ({ id: 'live', status: 'running', startedAt: 0, durationMs: 6e4, progress, slot: sl, task: 'Now' })
const last = <T,>(m: Map<string, T>, id: string) => m.get(id)!

describe('world plant layer', () => {
  it('reuses wave-2 instancing and owns every instance for picking', () => {
    const ps = [plant(0), plant(1), plant(2)], inp = layerInput(ps, null, new Map())
    const groups = ownedGroups(inp.plants, inp.placements, inp.wilted)
    expect(groups.map(({ key, shape, instances }) => ({ key, shape, instances }))).toEqual(buildInstances(inp.plants, inp.placements, inp.wilted))
    expect(new Set(groups.flatMap((g) => g.owners.map((_, n) => pickOwner(g, n))))).toEqual(new Set(ps.map((p) => p.id)))
  })
  it('scales by age: mature plants are larger than fresh ones', () => {
    const s = worldSessions(1)[0], t = layerInput([{ ...plant(0), growth: sessionGrowth(s, s.finishedAt) }, plant(1)], null, new Map()).targets
    expect([last(t, 'w-1') < 0.5, last(t, 'w-2') > 0.9]).toEqual([true, true])
  })
  it('keeps abandoned attempts as persistent wilted stems', () => {
    const inp = layerInput([plant(0, 'attempt', 'a1'), plant(1)], null, new Map())
    expect([[...inp.wilted], last(inp.targets, 'a1')]).toEqual([['a1'], 1])
    expect(ownedGroups(inp.plants, inp.placements, inp.wilted).some((g) => g.owners.some((o) => o.sessionId === 'a1'))).toBe(true)
  })
  it('grows the live plant with timer progress on its reserved slot', () => {
    const m = newMotion(), inp = layerInput([plant(0, 'live', 'live')], { id: 'live', slot: slot(9) }, new Map())
    expect(inp.placements[0]).toMatchObject({ x: 9.5, z: 0.5 })
    const at = (p: number) => last(stepFrames(inp.targets, m, active(p), 0, 1, true), 'live').scale[1]
    expect([at(0), at(0.5), at(1)]).toEqual([liveGrowth(0).scale, liveGrowth(0.5).scale, liveGrowth(1).scale])
  })
  it('keeps the tile and bounces once when the live plant completes', () => {
    const pos = new Map<string, Pos>(), m = newMotion()
    layerInput([plant(0, 'live', 'live')], { id: 'live', slot: slot(9) }, pos)
    markEntries(m, [plant(0, 'live', 'live')], 0)
    const done = [plant(5, 'session', 'live')], inp = layerInput(done, null, pos)
    expect(inp.placements[0]).toMatchObject({ x: 9.5, z: 0.5, rotation: 0.9 })
    markEntries(m, done, 100)
    expect(last(stepFrames(inp.targets, m, null, 100 + GROW_MS / 4, 0.016, false), 'live').drop).toBeGreaterThan(0)
    expect(last(stepFrames(inp.targets, m, null, 100 + GROW_MS, 0.016, false), 'live').drop).toBe(0)
  })
  it('bounces replay entries but not plants present on first build; reduced motion is static', () => {
    const m = newMotion(), first = [plant(0)], next = [plant(0), plant(1)]
    markEntries(m, first, 0); markEntries(m, next, 0)
    expect([...m.born.keys()]).toEqual(['w-2'])
    const t = layerInput(next, null, new Map()).targets
    expect(last(stepFrames(t, m, null, 10, 0.016, true), 'w-2')).toEqual({ sway: 0, scale: Array(3).fill(last(t, 'w-2')), drop: 0 })
    expect(last(stepFrames(t, m, null, 10, 0.016, false), 'w-1').drop).toBe(0)
  })
})
