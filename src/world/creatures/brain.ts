import type { Bounds, Decoration, WorldPlant } from '../contracts'

export type Kind = 'bee' | 'butterfly' | 'bird' | 'rabbit' | 'hedgehog' | 'frog'
export type Mode = 'move' | 'rest' | 'hop' | 'leave' | 'away'
export interface Spot { x: number; y: number; z: number }
export interface Habitat { flowers: Spot[]; perches: Spot[]; ground: Spot[]; edge: Spot[] }
export interface Agent { kind: Kind; seed: number; n: number; mode: Mode; t: number; dur: number; from: Spot; to: Spot; yaw: number }
export interface Pose extends Spot { yaw: number; flap: number }
export const CAPS = { bee: 6, butterfly: 4, bird: 3, critter: 4 }
export const CRITTERS: Kind[] = ['rabbit', 'hedgehog', 'frog']
const isCritter = (k: Kind) => CRITTERS.includes(k)

/** Deterministic 0..1 from (seed, step counter): same agent history, same choices. */
export function rand(seed: number, n: number): number {
  let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(n + 1, 0xc2b2ae35)
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h ^= h >>> 13
  return (h >>> 0) / 4294967296
}
const pick = <T,>(list: T[], r: number) => list[Math.floor(r * list.length) % list.length]
const live = (p: WorldPlant) => p.growth.stage !== 'wilted' && p.growth.stage !== 'seed'

/** Where creatures can go: flower tops, tree tops and fences/lanterns, ground between plants, the island edge. */
export function habitat(plants: WorldPlant[], decorations: Decoration[], b: Bounds): Habitat {
  const up = plants.filter(live)
  const flowers = up.filter((p) => p.spec.species === 'flower').map((p) => ({ x: p.slot.x, y: 0.75 * p.growth.scale + 0.15, z: p.slot.z }))
  const perches = [...up.filter((p) => p.spec.species === 'tree').map((p) => ({ x: p.slot.x, y: 1.5 * p.growth.scale, z: p.slot.z })),
    ...decorations.filter((d) => d.kind === 'fence' || d.kind === 'lantern').map((d) => ({ x: d.x, y: d.kind === 'fence' ? 0.55 : 0.95, z: d.z }))]
  const ground = plants.map((p) => ({ x: p.slot.x + 0.5, y: 0, z: p.slot.z + 0.5 }))
  const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2
  const edge = [[b.minX - 3, cz], [b.maxX + 3, cz], [cx, b.minZ - 3], [cx, b.maxZ + 3]].map(([x, z]) => ({ x, y: 5, z }))
  return { flowers, perches, ground: ground.length ? ground : [{ x: cx, y: 0, z: cz }], edge }
}

/** Capped by constants, never by session count. */
export function spawn(h: Habitat, plantCount: number): Agent[] {
  const at = (kind: Kind, seed: number, s: Spot, mode: Mode = 'rest'): Agent =>
    ({ kind, seed, n: 0, mode, t: 0, dur: 0.5 + rand(seed, 0) * 2, from: s, to: s, yaw: rand(seed, 99) * 6.28 })
  const out: Agent[] = []
  const nf = h.flowers.length
  for (let i = 0; i < Math.min(CAPS.bee, nf); i++) out.push(at('bee', 100 + i, h.flowers[i]))
  for (let i = 0; i < Math.min(CAPS.butterfly, Math.ceil(nf / 3)); i++) out.push(at('butterfly', 200 + i, pick(h.flowers, rand(200 + i, 7))))
  for (let i = 0; i < CAPS.bird; i++) out.push(at('bird', 300 + i, h.edge[i % 4], 'away'))
  const nc = plantCount ? Math.min(CAPS.critter, 2 + Math.floor(plantCount / 25)) : 0
  for (let i = 0; i < nc; i++) out.push(at(CRITTERS[i % 3], 400 + i, pick(h.ground, rand(400 + i, 7))))
  return out
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k
const ease = (k: number) => k * k * (3 - 2 * k)
/** Pure: where the agent is drawn. Arcs for flights and hops, a meander for butterflies, hover jitter for bees. */
export function pose(a: Agent): Pose {
  const k = a.dur > 0 ? Math.min(1, a.t / a.dur) : 1, e = ease(k), arc = Math.sin(Math.PI * k)
  const flying = a.mode === 'move' || a.mode === 'leave'
  const lift = a.mode === 'hop' ? (isCritter(a.kind) ? 0.45 : 0.15) : flying && !isCritter(a.kind) ? { bee: 0.3, butterfly: 0.6 }[a.kind as 'bee'] ?? 1.2 : 0
  const side = a.kind === 'butterfly' && flying ? Math.sin(k * Math.PI * 3) * 0.4 * arc : 0
  const hover = a.kind === 'bee' && a.mode === 'rest' ? 0.06 : 0
  const walk = isCritter(a.kind) && a.mode === 'move' ? Math.abs(Math.sin(a.t * 9)) * 0.05 : 0
  const flap = a.kind === 'butterfly' ? Math.sin(a.t * (flying ? 18 : 3)) : a.kind === 'bird' && flying ? Math.sin(a.t * 14) : 0
  return { x: lerp(a.from.x, a.to.x, e) + Math.cos(a.yaw) * side + Math.sin(a.t * 7) * hover * 0.6,
    y: lerp(a.from.y, a.to.y, e) + arc * lift + Math.sin(a.t * 6) * hover + walk, z: lerp(a.from.z, a.to.z, e) - Math.sin(a.yaw) * side, yaw: a.yaw, flap }
}

function go(a: Agent, mode: Mode, to: Spot, dur: number): Agent {
  const { x, y, z } = pose(a), dx = to.x - x, dz = to.z - z
  return { ...a, n: a.n + 1, mode, t: 0, dur, from: { x, y, z }, to, yaw: Math.hypot(dx, dz) > 0.01 ? Math.atan2(dx, dz) : a.yaw }
}
const near = (s: Spot, h: Habitat, r: number) => { const c = h.ground.filter((g) => Math.hypot(g.x - s.x, g.z - s.z) <= r); return c.length ? c : h.ground }

/** One tick of the state machine. `near` = camera target close (birds take off); `tapped` = critter hops away. */
export function step(a0: Agent, h: Habitat, dt: number, ev: { near?: boolean; tapped?: boolean } = {}): Agent {
  const a = { ...a0, t: a0.t + dt }, r = (salt: number) => rand(a.seed, a.n * 7 + salt)
  if (ev.tapped && isCritter(a.kind) && a.mode !== 'hop') {
    const far = h.ground.reduce((b, g) => (Math.hypot(g.x - a.to.x, g.z - a.to.z) > Math.hypot(b.x - a.to.x, b.z - a.to.z) ? g : b), pick(h.ground, r(1)))
    const d = Math.hypot(far.x - a.to.x, far.z - a.to.z)
    return go(a, 'hop', d > 3 ? { x: lerp(a.to.x, far.x, 3 / d), y: 0, z: lerp(a.to.z, far.z, 3 / d) } : far, 0.7)
  }
  if (ev.near && a.kind === 'bird' && (a.mode === 'rest' || a.mode === 'hop')) return go(a, 'leave', pick(h.edge, r(2)), 2.5)
  if (a.t < a.dur) return a
  const perches = h.perches.length ? h.perches : h.ground
  switch (a.kind) {
    case 'bee': return a.mode === 'rest' ? go(a, 'move', pick(h.flowers, r(3)), 0.6 + r(4) * 0.6) : go(a, 'rest', a.to, 1.5 + r(5) * 1.5)
    case 'butterfly': return a.mode === 'rest' ? go(a, 'move', pick(h.flowers, r(3)), 3 + r(4) * 2) : go(a, 'rest', a.to, 1 + r(5) * 1.5)
    case 'bird':
      if (a.mode === 'away') return go(a, 'move', pick(perches, r(3)), 3)
      if (a.mode === 'leave') return go(a, 'away', a.to, 4 + r(4) * 6)
      if (a.mode === 'rest' && r(5) < 0.25) return go(a, 'leave', pick(h.edge, r(6)), 2.5)
      if (a.mode === 'rest') return go(a, 'hop', { ...a.to, x: a.to.x + (r(6) - 0.5) * 0.3, z: a.to.z + (r(7) - 0.5) * 0.3 }, 0.3)
      return go(a, 'rest', a.to, 0.8 + r(4) * 1.5)
    default: {
      if (a.mode !== 'rest') return go(a, 'rest', a.to, 1 + r(4) * 2.5)
      const g = pick(near(a.to, h, 2.5), r(3)), off = { x: g.x + (r(5) - 0.5) * 0.6, y: 0, z: g.z + (r(6) - 0.5) * 0.6 }
      return go(a, 'move', off, Math.max(1, Math.hypot(off.x - a.to.x, off.z - a.to.z) / 0.5))
    }
  }
}
