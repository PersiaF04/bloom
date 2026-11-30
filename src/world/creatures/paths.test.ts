import { describe, expect, it } from 'vitest'
import type { WorldPlant } from '../contracts'
import { MAX_BEES, MAX_BUTTERFLIES, planCreatures, poseAt } from './paths'

const B = { minX: -5, maxX: 5, minZ: -5, maxZ: 5 }
const plant = (i: number, species = 'flower', stage = 'mature') =>
  ({ id: `p${i}`, spec: { species }, slot: { x: i, z: 2 * i }, growth: { stage } }) as unknown as WorldPlant
const many = (n: number) => Array.from({ length: n }, (_, i) => plant(i))

describe('creatures', () => {
  it('places bees on flowers only, within orbit of the flower', () => {
    const cs = planCreatures([plant(1), plant(2, 'tree'), plant(3, 'flower', 'wilted')], B)
    const bees = cs.filter((c) => c.kind === 'bee')
    expect(bees).toHaveLength(1)
    const p = poseAt(bees[0], 7, false)
    expect(Math.hypot(p.x - 1, p.z - 2)).toBeCloseTo(bees[0].r)
  })
  it('caps counts independent of plant count and has one bird', () => {
    for (const n of [0, 10, 500]) {
      const cs = planCreatures(many(n), B)
      expect(cs.filter((c) => c.kind === 'bee').length).toBeLessThanOrEqual(MAX_BEES)
      expect(cs.filter((c) => c.kind === 'butterfly').length).toBeLessThanOrEqual(MAX_BUTTERFLIES)
      expect(cs.filter((c) => c.kind === 'bird')).toHaveLength(1)
    }
    expect(planCreatures(many(500), B)).toHaveLength(planCreatures(many(50), B).length)
  })
  it('is deterministic and freezes under reduced motion', () => {
    const c = planCreatures(many(3), B)[0]
    expect(poseAt(c, 3.3, false)).toEqual(poseAt(c, 3.3, false))
    expect(poseAt(c, 1, false)).not.toEqual(poseAt(c, 2, false))
    expect(poseAt(c, 1, true)).toEqual(poseAt(c, 99, true))
  })
})
