import type { Bounds, WorldPlant } from '../contracts'

export const MAX_BEES = 6, MAX_BUTTERFLIES = 4
export interface Creature { kind: 'bee' | 'butterfly' | 'bird'; cx: number; cz: number; r: number; h: number; speed: number; phase: number }
export interface Pose { x: number; y: number; z: number; yaw: number }

/** Pure: counts are capped by constants, never by session count; bees orbit flower plants. */
export function planCreatures(plants: WorldPlant[], bounds: Bounds): Creature[] {
  const flowers = plants.filter((p) => p.spec.species === 'flower' && p.growth.stage !== 'wilted' && p.growth.stage !== 'seed')
  const bees = flowers.slice(0, MAX_BEES).map((p, i): Creature => ({ kind: 'bee', cx: p.slot.x, cz: p.slot.z, r: 0.45, h: 0.9, speed: 2.2, phase: i * 1.7 }))
  const mx = (bounds.minX + bounds.maxX) / 2, mz = (bounds.minZ + bounds.maxZ) / 2
  const sx = (bounds.maxX - bounds.minX) / 2, sz = (bounds.maxZ - bounds.minZ) / 2
  const n = flowers.length ? MAX_BUTTERFLIES : 0
  const flies = Array.from({ length: n }, (_, i): Creature => ({ kind: 'butterfly', cx: mx + (i % 2 ? 0.3 : -0.3) * sx, cz: mz + (i < 2 ? 0.3 : -0.3) * sz, r: 1.2, h: 1.2, speed: 0.6, phase: i * 1.57 }))
  const bird: Creature = { kind: 'bird', cx: mx, cz: mz, r: Math.max(sx, sz) + 2, h: 5, speed: 0.15, phase: 0 }
  return [...bees, ...flies, bird]
}

/** Pure in (creature, time): same inputs give the same pose; reduced motion pins time to 0. */
export function poseAt(c: Creature, seconds: number, reduced: boolean): Pose {
  const a = c.phase + (reduced ? 0 : seconds) * c.speed
  const bob = c.kind === 'butterfly' ? Math.sin(a * 5) * 0.15 : c.kind === 'bee' ? Math.sin(a * 3) * 0.08 : 0
  return { x: c.cx + Math.cos(a) * c.r, y: c.h + bob, z: c.cz + Math.sin(a) * c.r, yaw: -a }
}
