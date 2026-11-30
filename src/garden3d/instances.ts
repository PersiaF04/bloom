import type { Placement, Plant3DSpec } from '../wave2/contracts'
import { hashId } from './spec'

export type Shape = 'cylinder' | 'blob'
export interface Instance { x: number; y: number; z: number; rotY: number; tilt: number; sx: number; sy: number; sz: number; color: number }
export interface Group { key: string; shape: Shape; instances: Instance[] }

const WARM_GREEN = [0x8fc45a, 0x9ccb62, 0x7fb850, 0xa5cf6a]
const BARK = 0x8a6140, WILT = 0x8a7a5c

/** HSL (h in degrees) to packed 0xRRGGBB. */
export function hslHex(h: number, s: number, l: number): number {
  const k = (n: number) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))))
  return (f(0) << 16) | (f(8) << 8) | f(4)
}


/**
 * Pure: turns specs + placements into instance groups keyed `species:part`. Group count depends on species
 * only, so draw calls stay constant however many sessions exist. Sessions without a placement are skipped;
 * ids in `wilted` render as a drooping grey-brown stem with a small dried head.
 */
export function buildInstances(plants: Plant3DSpec[], placements: Placement[], wilted: ReadonlySet<string> = new Set()): Group[] {
  const at = new Map(placements.map((p) => [p.sessionId, p]))
  const groups = new Map<string, Group>()
  const add = (key: string, shape: Shape, i: Instance) => {
    const g = groups.get(key) ?? { key, shape, instances: [] }
    g.instances.push(i)
    groups.set(key, g)
  }
  for (const p of plants) {
    const pl = at.get(p.sessionId)
    if (!pl) continue
    const h = 0.4 + (p.spec.height / 120) * 1.5
    const base = { x: pl.x, z: pl.z, rotY: pl.rotation, tilt: 0 }
    const part = (key: string, shape: Shape, dy: number, w: number, hh: number, color: number, o: Partial<Instance> = {}) =>
      add(`${p.species}:${key}`, shape, { ...base, y: dy, sx: w, sy: hh, sz: w, color, ...o })
    const leaf = WARM_GREEN[hashId(p.sessionId) % WARM_GREEN.length], bloom = hslHex(p.spec.hue, 0.78, 0.68)
    if (wilted.has(p.sessionId)) {
      part('stem', 'cylinder', h * 0.3, 0.07, h * 0.7, WILT, { tilt: 0.9 })
      part('head', 'blob', h * 0.38, 0.14, 0.14, WILT, { x: pl.x + 0.3 })
    } else if (p.species === 'tree') {
      part('trunk', 'cylinder', h * 0.25, 0.2, h * 0.5, BARK)
      part('crown', 'blob', h * 0.7, 0.62, 0.55, leaf)
      part('crown', 'blob', h * 0.95, 0.42, 0.4, leaf, { x: pl.x + 0.12 })
      part('bloom', 'blob', h * 0.8, 0.14, 0.14, bloom, { z: pl.z + 0.45 })
    } else if (p.species === 'bush') {
      part('mound', 'blob', h * 0.25, 0.5, 0.4 + h * 0.15, leaf)
      part('mound', 'blob', h * 0.35, 0.34, 0.3, leaf, { x: pl.x + 0.2 })
      part('bloom', 'blob', h * 0.5, 0.13, 0.13, bloom, { z: pl.z + 0.28 })
    } else {
      part('stem', 'cylinder', h * 0.35, 0.07, h * 0.7, leaf)
      part('petal', 'blob', h * 0.74, 0.3, 0.17, bloom)
      part('centre', 'blob', h * 0.78, 0.13, 0.13, hslHex(p.spec.hue + 140, 0.8, 0.6))
    }
  }
  return [...groups.values()]
}

/** Draw calls = group count (species/part), independent of sessions. */
export const drawCalls = (groups: Group[]) => groups.length
