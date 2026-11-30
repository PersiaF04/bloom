import { hashId } from '../../garden3d/spec'
import type { Member, SharedPlant } from '../../team/contracts'
import type { Bounds, CameraTarget, District, Slot } from '../contracts'
import { DISTRICT_COLS } from '../layout'

/** The fields the team view reads from src/team/contracts (tests and previews may omit the optional ones). */
export type TeamPlantIn = Pick<SharedPlant, 'memberId' | 'displayName' | 'sessionId' | 'minutes' | 'at'> & Partial<Pick<SharedPlant, 'species' | 'hue' | 'task'>>
export type TeamMemberIn = Pick<Member, 'id' | 'displayName'>
/** A member's district. `week` holds the member id so TerrainTiles' keyed signs are reused unchanged. */
export interface TeamDistrict extends District { memberId: string; banner: string }
export interface TeamLayout { slots: Slot[]; districts: TeamDistrict[]; bounds: Bounds; home: CameraTarget }

const GAP = 2 // empty tiles between districts, as in the week layout
const STRIDE = DISTRICT_COLS + GAP
/** Warm, distinct banner cloths in join order: coin, leaf, sky, orange, teal, plum, moss, brick (no pink). */
export const BANNERS = ['#e8c24a', '#5fa83f', '#4f8fc9', '#e08a3c', '#3aa39a', '#8a6bbf', '#9aa83a', '#b8573f'] as const
const tilePos = (ox: number, t: number) => ({ x: ox + (t % DISTRICT_COLS) + 0.5, z: Math.floor(t / DISTRICT_COLS) + 0.5 })

/**
 * Pure, append-only: each member keeps the column (and banner) they first got and plants never move, so a teammate
 * joining or a new plant arriving never reshuffles the island. New members take the first free column in join order;
 * tile 0 of each district holds the banner, plants fill tiles 1.. oldest first.
 */
export function layoutTeam(members: TeamMemberIn[], plants: TeamPlantIn[], prev?: TeamLayout): TeamLayout {
  const names = new Map<string, string>()
  for (const m of members) names.set(m.id, m.displayName) // join order decides new columns
  for (const p of plants) if (!names.has(p.memberId)) names.set(p.memberId, p.displayName)
  const cols = new Map<string, number>()
  for (const d of prev?.districts ?? []) if (names.has(d.memberId)) cols.set(d.memberId, d.bounds.minX / STRIDE)
  for (const id of names.keys()) if (!cols.has(id)) { let c = 0; while ([...cols.values()].includes(c)) c++; cols.set(id, c) }

  const live = new Set(plants.filter((p) => cols.has(p.memberId)).map((p) => p.sessionId))
  const slots = (prev?.slots ?? []).filter((s) => live.has(s.id))
  const used = new Map<string, Set<number>>()
  const take = (id: string, t: number) => { const u = used.get(id) ?? new Set<number>(); u.add(t); used.set(id, u) }
  for (const s of slots) take(s.week, Math.floor(s.z) * DISTRICT_COLS + Math.floor(s.x - cols.get(s.week)! * STRIDE))
  const have = new Set(slots.map((s) => s.id))
  const fresh = plants.filter((p) => live.has(p.sessionId) && !have.has(p.sessionId)).sort((a, b) => a.at - b.at || (a.sessionId < b.sessionId ? -1 : 1))
  for (const p of fresh) {
    const ox = cols.get(p.memberId)! * STRIDE, u = used.get(p.memberId)
    let t = 1; while (u?.has(t)) t++
    take(p.memberId, t); have.add(p.sessionId)
    slots.push({ id: p.sessionId, week: p.memberId, rotation: (hashId(p.sessionId) % 628) / 100, ...tilePos(ox, t) })
  }

  const districts: TeamDistrict[] = [...cols].sort((a, b) => a[1] - b[1]).map(([memberId, c]) => {
    const u = used.get(memberId) ?? new Set<number>(), ox = c * STRIDE, rows = Math.floor(Math.max(0, ...u) / DISTRICT_COLS) + 1
    return { memberId, week: memberId, label: names.get(memberId)!, banner: BANNERS[c % BANNERS.length], plants: u.size,
      bounds: { minX: ox, maxX: ox + DISTRICT_COLS, minZ: 0, maxZ: rows }, sign: { x: ox + DISTRICT_COLS / 2, z: -0.5 } }
  })
  const maxX = Math.max(DISTRICT_COLS, ...districts.map((d) => d.bounds.maxX)), maxZ = Math.max(1, ...districts.map((d) => d.bounds.maxZ))
  return { slots, districts, bounds: { minX: -1, maxX: maxX + 1, minZ: -1, maxZ: maxZ + 1 }, home: { x: maxX / 2, z: maxZ / 2, zoom: 1 } }
}
