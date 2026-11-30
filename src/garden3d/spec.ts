import type { Session } from '../contracts'
import type { Plant3DSpec, Species } from '../wave2/contracts'
import { generatePlantSpec } from '../plants/generate'

/** FNV-1a 32-bit hash of a string; the deterministic source of per-id variation. */
export function hashId(id: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x01000193)
  return h >>> 0
}

/** 15 min (and shorter) is a flower, 25 a bush, 50 a tree; in-between lengths round down to the packet below. */
export function speciesFor(minutes: number): Species {
  return minutes >= 50 ? 'tree' : minutes >= 25 ? 'bush' : 'flower'
}

/**
 * Timezone policy: the hour is always read in UTC, never the viewer's zone, so one session renders identically on
 * every device and after travel. (The 2D garden keeps its local-time hour; it is untouched.)
 */
export function hourOfDay(at: number): number {
  return new Date(at).getUTCHours()
}

/** Pure and deterministic per session: same session in, same Plant3DSpec out. */
export function plant3dSpec(s: Session): Plant3DSpec {
  const hourOfDay_ = hourOfDay(s.startedAt)
  const spec = generatePlantSpec(hashId(s.id), s.minutes, hourOfDay_)
  return { sessionId: s.id, species: speciesFor(s.minutes), spec, hourOfDay: hourOfDay_ }
}
