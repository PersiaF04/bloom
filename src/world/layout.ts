import { hashId } from '../garden3d/spec'
import { RING_EVERY, type Bounds, type District, type LayoutItem, type Slot, type WeekKey, type WorldLayout } from './contracts'

/**
 * Why not `slotFor` (garden3d/placement.ts)? Its spiral clamps r to ISLAND_RADIUS, so past ~20 pins every new
 * plant lands on the same circle and overlaps; and one island has no notion of a per-week district. Here we keep its
 * conventions (hashId-derived rotation, append-only stability, oldest-first + id tiebreak) but allocate whole tiles.
 */
export const DISTRICT_COLS = 6
const GAP = 2 // empty tiles between districts
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const pad = (n: number) => String(n).padStart(2, '0')

/** Local-calendar Monday of the week containing `ms`, as 'YYYY-MM-DD'. */
export function weekKey(ms: number): WeekKey {
  const d = new Date(ms); d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
const labelOf = (w: WeekKey) => `Week of ${MONTHS[+w.slice(5, 7) - 1]} ${+w.slice(8)}`
/** Tile 0 of every district is reserved for the live (running) session; plants take tiles 1.. row-major. */
const tilePos = (originX: number, t: number) => ({ x: originX + (t % DISTRICT_COLS) + 0.5, z: Math.floor(t / DISTRICT_COLS) + 0.5 })
const rotationOf = (id: string) => (hashId(id) % 628) / 100
const slotAt = (id: string, week: WeekKey, originX: number, t: number): Slot => ({ id, week, rotation: rotationOf(id), ...tilePos(originX, t) })

export function layoutWorld(items: LayoutItem[], prev?: WorldLayout, now: number = Date.now()): WorldLayout {
  const slots: Slot[] = []
  const ids = new Set(items.map((i) => i.id))
  for (const s of prev?.slots ?? []) if (ids.has(s.id)) slots.push(s)
  const have = new Set(slots.map((s) => s.id))
  const origins = new Map<WeekKey, number>((prev?.districts ?? []).map((d) => [d.week, d.bounds.minX]))
  const used = new Map<WeekKey, Set<number>>()
  const tileOf = (s: Slot, ox: number) => Math.floor(s.z) * DISTRICT_COLS + Math.floor(s.x - ox)
  const originFor = (w: WeekKey) => {
    if (!origins.has(w)) origins.set(w, Math.max(0, ...[...origins.values()].map((o) => o + DISTRICT_COLS + GAP)))
    return origins.get(w)!
  }
  for (const s of slots) { const set = used.get(s.week) ?? new Set<number>(); set.add(tileOf(s, originFor(s.week))); used.set(s.week, set) }
  const fresh = items.filter((i) => !have.has(i.id)).sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1))
  // Weeks new to the layout take columns in chronological order, so a cold build never depends on input order.
  for (const w of [...new Set(fresh.map((i) => weekKey(i.at)))].sort()) originFor(w)
  for (const it of fresh) {
    const w = weekKey(it.at), ox = originFor(w), set = used.get(w) ?? new Set<number>()
    let t = 1; while (set.has(t)) t++
    set.add(t); used.set(w, set); slots.push(slotAt(it.id, w, ox, t))
  }
  if (!origins.size) originFor(weekKey(now))
  const weeks = [...origins.keys()].sort()
  const districts: District[] = weeks.map((week) => {
    const set = used.get(week) ?? new Set<number>(), maxT = Math.max(0, ...set), ox = origins.get(week)!
    const bounds: Bounds = { minX: ox, maxX: ox + DISTRICT_COLS, minZ: 0, maxZ: Math.floor(maxT / DISTRICT_COLS) + 1 }
    return { week, label: labelOf(week), bounds, sign: { x: ox + DISTRICT_COLS / 2, z: -0.5 }, plants: set.size }
  })
  const rings = 1 + Math.floor(items.filter((i) => i.kind === 'session').length / RING_EVERY) + (weeks.length - 1)
  const u = districts.reduce((b, d) => ({ minX: Math.min(b.minX, d.bounds.minX), maxX: Math.max(b.maxX, d.bounds.maxX), minZ: 0, maxZ: Math.max(b.maxZ, d.bounds.maxZ) }),
    { minX: Infinity, maxX: -Infinity, minZ: 0, maxZ: 0 })
  const bounds = { minX: u.minX - rings, maxX: u.maxX + rings, minZ: u.minZ - rings, maxZ: u.maxZ + rings }
  const newest = districts[districts.length - 1]
  const liveSlot = slotAt('live', newest.week, newest.bounds.minX, 0)
  const home = { x: (newest.bounds.minX + newest.bounds.maxX) / 2, z: (newest.bounds.minZ + newest.bounds.maxZ) / 2, zoom: 1 }
  return { slots, districts, bounds, rings, liveSlot, home }
}
