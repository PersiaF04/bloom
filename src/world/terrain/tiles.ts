import type { Bounds, WorldModel } from '../contracts'
import { easeBounce } from '../../garden3d/motion'

/** Pond-green ground (oklch 0.4 0.075 170) lifted for daylight, wood for signs; original chunky palette. */
export const TILE_COLORS = { grass: '#74b04f', water: '#3f8fa6', wood: '#a07040', plank: '#c79a5e', ink: '#3d2410' } as const
export const RISE_MS = 900
export const RISE_DEPTH = 0.6
export interface Tile { key: string; x: number; z: number; ring: number } // ring 0 = inside a district; k = k-th unlocked ring

/** Font size (px on a 384x128 plank canvas) so a week label fits on one line: 'Week of Sep 28' is the longest. */
export const signText = (label: string) => ({ size: Math.min(64, Math.floor(600 / Math.max(1, label.length))) })

export const tileKey = (x: number, z: number) => `${x},${z}`

/** Every tile in the world bounds (districts plus unlocked rings), so weeks join into one compact landmass. */
export function tilesOf(m: Pick<WorldModel, 'districts' | 'bounds'>): Tile[] {
  const out: Tile[] = [], b: Bounds = m.bounds, off = (lo: number, v: number, hi: number) => Math.max(lo - v, v - (hi - 1), 0)
  for (let x = Math.floor(b.minX); x < b.maxX; x++) for (let z = Math.floor(b.minZ); z < b.maxZ; z++) {
    const ring = Math.min(...m.districts.map((d) => Math.max(off(d.bounds.minX, x, d.bounds.maxX), off(d.bounds.minZ, z, d.bounds.maxZ))))
    out.push({ key: tileKey(x, z), x, z, ring })
  }
  return out.sort((a, c) => a.ring - c.ring || a.x - c.x || a.z - c.z)
}

/** Keys that rise: new since `known`, and none before hydration, so a replay or reload never flashes. */
export const risingKeys = (known: ReadonlySet<string>, tiles: readonly Tile[], hydrated: boolean) =>
  hydrated ? tiles.filter((t) => !known.has(t.key)).map((t) => t.key) : []

/** Height offset and water-to-grass mix at progress k; reduced motion fades in place instead of rising. */
export function tileLook(k: number, reduced: boolean): { y: number; mix: number } {
  const c = Math.min(1, Math.max(0, k))
  return reduced ? { y: 0, mix: c } : { y: RISE_DEPTH * (Math.min(1, easeBounce(c)) - 1) || 0, mix: 1 }
}
