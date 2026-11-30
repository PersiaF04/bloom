import { describe, expect, it } from 'vitest'
import type { Session } from '../contracts'
import { buildInstances, drawCalls, hslHex } from './instances'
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
})
