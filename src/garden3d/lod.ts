import type { Placement } from '../wave2/contracts'
import type { Group, Instance } from './instances'

export const CHUNK = 16 // world units per spatial batch
export const NEAR = 18, FAR = 24 // detail shows inside NEAR, hides past FAR (hysteresis band between)
export const DETAIL_PARTS: ReadonlySet<string> = new Set(['bloom', 'centre', 'head']) // small parts dropped at distance
const GROW_MAX = 1.15, SWAY = 0.035, DROP_MAX = 1.6 // motion envelope: grow overshoot, sway radians, fall height
export interface Sphere { x: number; y: number; z: number; r: number }
export interface Chunk extends Group { owners: Placement[]; detail: boolean; sphere: Sphere }
type Owned = Group & { owners: Placement[] }

export const isDetail = (key: string) => DETAIL_PARTS.has(key.slice(key.indexOf(':') + 1))

/** Conservative sphere that holds every instance through grow overshoot, sway and the drop-in fall. */
export function boundsOf(items: Instance[], owners: Placement[]): Sphere {
  if (!items.length) return { x: 0, y: 0, z: 0, r: 0 }
  const xs = owners.map((o) => o.x), zs = owners.map((o) => o.z)
  const c = { x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2 }
  let r = 0
  items.forEach((i, n) => {
    const o = owners[n], px = i.x - o.x, pz = i.z - o.z
    const reach = Math.hypot(px, i.y, pz) + Math.hypot(0.7 * Math.max(i.sx, i.sz), 0.5 * i.sy) // geometry half-extent
    r = Math.max(r, Math.hypot(o.x - c.x, o.z - c.z) + reach * (GROW_MAX + SWAY) + DROP_MAX)
  })
  return { x: c.x, y: DROP_MAX / 2, z: c.z, r: r + DROP_MAX / 2 }
}

/** Splits a species/part group into spatial batches; `owners` and instance order stay aligned for picking. */
export function chunkGroups(groups: Owned[], size = CHUNK): Chunk[] {
  const out: Chunk[] = []
  for (const g of groups) {
    const cells = new Map<string, { items: Instance[]; owners: Placement[] }>()
    g.instances.forEach((i, n) => {
      const o = g.owners[n], k = `${Math.floor(o.x / size)},${Math.floor(o.z / size)}`
      const c = cells.get(k) ?? cells.set(k, { items: [], owners: [] }).get(k)!
      c.items.push(i); c.owners.push(o)
    })
    cells.forEach((c, k) => out.push({ key: `${g.key}@${k}`, shape: g.shape, instances: c.items, owners: c.owners, detail: isDetail(g.key), sphere: boundsOf(c.items, c.owners) }))
  }
  return out
}

/** Detail on/off for a chunk at `dist` from the camera; keeps `prev` inside the NEAR..FAR band (no flicker). */
export const detailVisible = (dist: number, prev: boolean): boolean => (prev ? dist < FAR : dist < NEAR)

export const ZOOM_HIDE = 6, ZOOM_SHOW = 7 // orthographic px/unit: below the world rig floor (ZOOM_MIN 8, home ~9), so detail never hides there
/** Orthographic detail on/off from camera.zoom (the world rig sits ~35 units up, so distance never works there). */
export const detailVisibleZoom = (zoom: number, prev: boolean): boolean => (prev ? zoom > ZOOM_HIDE : zoom >= ZOOM_SHOW)
/** LOD dispatch: zoom for orthographic cameras, distance for perspective ones. */
export const detailVisibleFor = (cam: { isOrthographicCamera?: boolean; zoom: number }, dist: number, prev: boolean): boolean =>
  cam.isOrthographicCamera ? detailVisibleZoom(cam.zoom, prev) : detailVisible(dist, prev)
