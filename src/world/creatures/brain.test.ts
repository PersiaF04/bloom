import { describe, expect, it } from 'vitest'
import type { Decoration, WorldPlant } from '../contracts'
import { CAPS, habitat, pose, spawn, step, type Agent, type Habitat } from './brain'

const B = { minX: -5, maxX: 5, minZ: -5, maxZ: 5 }
const plant = (i: number, species = 'flower', stage = 'mature') =>
  ({ id: `p${i}`, spec: { species }, slot: { x: i % 8, z: Math.floor(i / 8) }, growth: { stage, scale: 1 } }) as unknown as WorldPlant
const fence: Decoration = { id: 'f', kind: 'fence', x: 2, z: 2, rotation: 0 }
const garden = (n: number) => Array.from({ length: n }, (_, i) => plant(i, ['flower', 'tree', 'bush'][i % 3]))
const run = (a: Agent, h: Habitat, secs: number, ev = {}) => { for (let t = 0; t < secs; t += 0.1) a = step(a, h, 0.1, ev); return a }
const of = (as: Agent[], k: string) => as.filter((a) => a.kind === k)

describe('creature brain', () => {
  it('caps every kind whatever the plant count, with 2-4 ground critters', () => {
    for (const n of [3, 30, 500]) {
      const as = spawn(habitat(garden(n), [], B), n)
      expect(of(as, 'bee').length).toBeLessThanOrEqual(CAPS.bee)
      expect(of(as, 'butterfly').length).toBeLessThanOrEqual(CAPS.butterfly)
      expect(of(as, 'bird')).toHaveLength(CAPS.bird)
      const critters = as.filter((a) => ['rabbit', 'hedgehog', 'frog'].includes(a.kind)).length
      expect(critters).toBeGreaterThanOrEqual(2); expect(critters).toBeLessThanOrEqual(4)
    }
    expect(of(spawn(habitat([plant(1, 'flower', 'wilted')], [], B), 1), 'bee')).toHaveLength(0)
  })
  it('is deterministic: same steps give the same states', () => {
    const h = habitat(garden(20), [fence], B), as = spawn(h, 20)
    expect(as.map((a) => run(a, h, 12))).toEqual(as.map((a) => run(a, h, 12)))
  })
  it('bees flit between flowers and hover on them', () => {
    const h = habitat(garden(20), [], B), bee = of(spawn(h, 20), 'bee')[0]
    const stops = new Set<string>()
    let a = bee
    for (let t = 0; t < 30; t += 0.1) { a = step(a, h, 0.1); if (a.mode === 'rest') { expect(h.flowers).toContainEqual(a.to); stops.add(`${a.to.x},${a.to.z}`) } }
    expect(stops.size).toBeGreaterThan(1)
  })
  it('birds fly in to a perch, then take off when the camera comes near', () => {
    const h = habitat(garden(20), [fence], B), bird = of(spawn(h, 20), 'bird')[0]
    let a = bird; while (!(a.mode === 'rest' || a.mode === 'hop')) a = step(a, h, 0.1)
    expect(h.perches.some((p) => Math.hypot(p.x - a.to.x, p.z - a.to.z) < 1.5)).toBe(true)
    a = step(a, h, 0.1, { near: true })
    expect(a.mode).toBe('leave'); expect(h.edge).toContainEqual(a.to)
  })
  it('critters wander on the ground and hop away when tapped', () => {
    const h = habitat(garden(20), [], B), c = spawn(h, 20).find((a) => a.kind === 'rabbit')!
    const walked = run(c, h, 10)
    expect(pose(walked).y).toBeLessThan(0.1)
    const hop = step(walked, h, 0.1, { tapped: true }), p0 = pose(walked)
    expect(hop.mode).toBe('hop')
    expect(Math.hypot(hop.to.x - p0.x, hop.to.z - p0.z)).toBeGreaterThan(1)
    expect(pose({ ...hop, t: hop.dur / 2 }).y).toBeGreaterThan(0.3)
  })
})
