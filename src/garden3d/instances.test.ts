import { describe, expect, it } from 'vitest'
import type { Session } from '../contracts'
import { Matrix4, Vector3 } from 'three'
import { buildInstances, drawCalls, hslHex } from './instances'
import { motionMatrix, ownedGroups, pickOwner } from './InstancedPlants'
import { placeSessions } from './placement'
import { plant3dSpec } from './spec'

const mk = (n: number, minutes: number): Session[] =>
  Array.from({ length: n }, (_, i) => ({ id: `s${minutes}-${i}`, minutes, startedAt: 1e12 + i * 1000, finishedAt: 0, seed: i }))
const build = (ss: Session[], wilted?: Set<string>) => buildInstances(ss.map(plant3dSpec), placeSessions(ss, []), wilted)

describe('instancing', () => {
  it('groups per species part and counts instances', () => {
    const g = build(mk(7, 15))
    expect(g.map((x) => x.key).sort()).toEqual(['flower:centre', 'flower:petal', 'flower:stem'])
    g.forEach((x) => expect(x.instances).toHaveLength(7))
  })
  it('draw calls scale with species, not sessions', () => {
    const sized = (n: number) => [...mk(n, 15), ...mk(n, 25), ...mk(n, 50)]
    const few = sized(2), many = sized(40)
    expect(drawCalls(build(many))).toBe(drawCalls(build(few)))
    expect(drawCalls(build(many))).toBeLessThanOrEqual(12)
  })
  it('sets transforms from placement and colours from spec', () => {
    const [s] = mk(1, 15), [pl] = placeSessions([s], [])
    const petal = build([s]).find((x) => x.key === 'flower:petal')!.instances[0]
    expect([petal.x, petal.z, petal.rotY]).toEqual([pl.x, pl.z, pl.rotation])
    expect(petal.color).toBe(hslHex(plant3dSpec(s).spec.hue, 0.78, 0.68))
  })
  it('is deterministic and skips unplaced sessions', () => {
    const ss = mk(3, 25)
    expect(build(ss)).toEqual(build(ss))
    expect(buildInstances(ss.map(plant3dSpec), [])).toEqual([])
  })
  it('renders wilted stems drooping and grey', () => {
    const ss = mk(2, 15)
    const g = build(ss, new Set([ss[0].id]))
    const stem = g.find((x) => x.key === 'flower:stem')!.instances
    expect(stem).toHaveLength(2)
    expect(stem.filter((i) => i.tilt > 0)).toHaveLength(1)
    expect(g.find((x) => x.key === 'flower:head')!.instances).toHaveLength(1)
  })
  it('updates correctly on add and remove', () => {
    const ss = mk(4, 50)
    expect(build([...ss, { ...ss[0], id: 'new' }])[0].instances).toHaveLength(5)
    expect(build(ss.slice(1))[0].instances).toHaveLength(3)
  })
  it('owns every instance by placement and matches the pure grouping', () => {
    const ss = [...mk(2, 15), ...mk(1, 50)], g = ownedGroups(ss.map(plant3dSpec), placeSessions(ss, []))
    expect(g.map(({ key, shape, instances }) => ({ key, shape, instances }))).toEqual(build(ss))
    expect(g.find((x) => x.key === 'tree:crown')!.owners.map((o) => o.sessionId)).toEqual([ss[2].id, ss[2].id])
  })
  it('picks the session owning an instance and ignores misses', () => {
    const ss = mk(3, 15), [petal] = ownedGroups(ss.map(plant3dSpec), placeSessions(ss, [])).filter((x) => x.key === 'flower:petal')
    expect([pickOwner(petal, 2), pickOwner(petal, 9), pickOwner(petal)]).toEqual([ss[2].id, null, null])
  })
  it('motion is identity at rest, squashes about the ground point, drops in while small and sways the top', () => {
    const at = (y: number, sway: number, s: number) => new Vector3(2, y, 3).applyMatrix4(motionMatrix(2, 3, { sway, scale: [s, s, s] }))
    expect([motionMatrix(2, 3, { sway: 0, scale: [1, 1, 1] }).equals(new Matrix4()), at(0, 0, 1.2).toArray(), at(1, 0, 1.2).y, at(0, 0, 0.5).y, at(1, 0.1, 1).x < 2]).toEqual([true, [2, 0, 3], 1.2, 0.8, true])
  })
})
