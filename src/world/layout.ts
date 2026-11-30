import { hashId } from '../garden3d/spec'
import { RING_EVERY, type Bounds, type District, type LayoutItem, type Slot, type WeekKey, type WorldLayout } from './contracts'

/**
 * Why not `slotFor` (garden3d/placement.ts)? Its spiral clamps r to ISLAND_RADIUS, so past ~20 pins every new
 * plant lands on the same circle and overlaps; and one island has no notion of a per-week district. Here we keep its
 * conventions (hashId-derived rotation, append-only stability, oldest-first + id tiebreak) but allocate whole tiles.
 * Each week fills a square spiral out from its own centre tile, and weeks take cells of a grid that grows as a square
 * (new corner first), so the island stays compact and roughly square instead of stretching into a strip.
 */
export const DISTRICT_COLS = 6
const CORE = 2, PITCH = 8 // a district spans at least its centre +-2 tiles; district centres sit 8 tiles apart
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const pad = (n: number) => String(n).padStart(2, '0')
const tileKey = (s: { x: number; z: number }) => `${Math.floor(s.x)},${Math.floor(s.z)}`

/** Local-calendar Monday of the week containing `ms`, as 'YYYY-MM-DD'. */
export function weekKey(ms: number): WeekKey {
  const d = new Date(ms); d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
const labelOf = (w: WeekKey) => `Week of ${MONTHS[+w.slice(5, 7) - 1]} ${+w.slice(8)}`
/** Square spiral offset of index i: 0 is the centre, then whole shells outward, so a district grows as a square. */
export function spiral(i: number): { x: number; z: number } {
  if (i === 0) return { x: 0, z: 0 }
  const k = Math.ceil((Math.sqrt(i + 1) - 1) / 2), j = i - (2 * k - 1) ** 2, side = Math.floor(j / (2 * k)), p = j % (2 * k)
  return [{ x: k, z: p - k + 1 }, { x: k - 1 - p, z: k }, { x: -k, z: k - 1 - p }, { x: p - k + 1, z: -k }][side]
}
/** District cell of index i: an n x n grid grows to (n+1) x (n+1) corner first, alternating +/- sides around 0. */
export function cellAt(i: number): { x: number; z: number } {
  const n = Math.floor(Math.sqrt(i)) + 1, j = i - (n - 1) ** 2, e = n % 2 === 0 ? Math.floor(n / 2) : -Math.floor((n - 1) / 2)
  if (j === 0) return { x: e, z: e }
  const t = e - Math.sign(e || 1) * Math.ceil(j / 2)
  return j % 2 ? { x: e, z: t } : { x: t, z: e }
}
const rotationOf = (id: string) => (hashId(id) % 628) / 100
const cellKey = (c: { x: number; z: number }) => `${c.x},${c.z}`
/** A district's grid cell, recovered from its bounds (they always hold the core around the centre tile). */
const cellOf = (b: Bounds) => ({ x: Math.round((b.minX + b.maxX - 1) / 2 / PITCH), z: Math.round((b.minZ + b.maxZ - 1) / 2 / PITCH) })

export function layoutWorld(items: LayoutItem[], prev?: WorldLayout, now: number = Date.now()): WorldLayout {
  const ids = new Set(items.map((i) => i.id))
  const slots: Slot[] = (prev?.slots ?? []).filter((s) => ids.has(s.id))
  const have = new Set(slots.map((s) => s.id)), weeksHeld = new Set(slots.map((s) => s.week))
  const taken = new Set(slots.map((s) => tileKey(s))), cells = new Map<WeekKey, { x: number; z: number }>()
  // A week with no plant left (e.g. the sample garden once real sessions start) gives its cell back.
  for (const d of prev?.districts ?? []) if (weeksHeld.has(d.week)) cells.set(d.week, cellOf(d.bounds))
  const cellFor = (w: WeekKey) => {
    if (!cells.has(w)) {
      const used = new Set([...cells.values()].map(cellKey))
      let i = 0; while (used.has(cellKey(cellAt(i)))) i++
      cells.set(w, cellAt(i))
    }
    return cells.get(w)!
  }
  const nextFree = (id: string, w: WeekKey): Slot => {
    const c = cellFor(w)
    for (let t = 0; ; t++) {
      const o = spiral(t), x = c.x * PITCH + o.x + 0.5, z = c.z * PITCH + o.z + 0.5
      if (!taken.has(tileKey({ x, z }))) return { id, week: w, rotation: rotationOf(id), x, z }
    }
  }
  const fresh = items.filter((i) => !have.has(i.id)).sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1))
  // Weeks new to the layout take cells in chronological order, so a cold build never depends on input order.
  for (const w of [...new Set(fresh.map((i) => weekKey(i.at)))].sort()) cellFor(w)
  for (const it of fresh) { const s = nextFree(it.id, weekKey(it.at)); taken.add(tileKey(s)); slots.push(s) }
  if (!cells.size) cellFor(weekKey(now))
  const weeks = [...cells.keys()].sort(), newestWeek = weeks[weeks.length - 1]
  const liveSlot = nextFree('live', newestWeek)
  const districts: District[] = weeks.map((week) => {
    const c = cells.get(week)!, cx = c.x * PITCH, cz = c.z * PITCH
    const own = slots.filter((s) => s.week === week).concat(week === newestWeek ? [liveSlot] : [])
    const bounds: Bounds = { minX: Math.min(cx - CORE, ...own.map((s) => s.x - 0.5)), maxX: Math.max(cx + CORE + 1, ...own.map((s) => s.x + 0.5)),
      minZ: Math.min(cz - CORE, ...own.map((s) => s.z - 0.5)), maxZ: Math.max(cz + CORE + 1, ...own.map((s) => s.z + 0.5)) }
    return { week, label: labelOf(week), bounds, sign: { x: cx + 0.5, z: bounds.minZ - 0.5 }, plants: own.length - (week === newestWeek ? 1 : 0) }
  })
  const rings = 1 + Math.floor(items.filter((i) => i.kind === 'session').length / RING_EVERY) + (weeks.length - 1)
  const u = districts.reduce((b, d) => ({ minX: Math.min(b.minX, d.bounds.minX), maxX: Math.max(b.maxX, d.bounds.maxX), minZ: Math.min(b.minZ, d.bounds.minZ), maxZ: Math.max(b.maxZ, d.bounds.maxZ) }),
    { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity })
  const bounds = { minX: u.minX - rings, maxX: u.maxX + rings, minZ: u.minZ - rings, maxZ: u.maxZ + rings }
  const newest = districts[districts.length - 1]
  const home = { x: (newest.bounds.minX + newest.bounds.maxX) / 2, z: (newest.bounds.minZ + newest.bounds.maxZ) / 2, zoom: 1 }
  return { slots, districts, bounds, rings, liveSlot, home }
}
