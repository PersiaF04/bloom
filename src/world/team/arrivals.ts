import { speciesFor } from '../../garden3d/spec'
import type { TeamPlantIn } from './layout'

export interface Arrivals<P> { arrivals: P[]; seen: Set<string> }

/**
 * Teammate plants new since the last poll, oldest first. `seen` is null before the first load, which only primes the
 * set: opening the team view (or reloading) never replays everyone's history as toasts. Your own plants never toast.
 */
export function detectArrivals<P extends TeamPlantIn>(seen: ReadonlySet<string> | null, plants: readonly P[], selfId: string | null): Arrivals<P> {
  const next = new Set(plants.map((p) => p.sessionId))
  if (!seen) return { arrivals: [], seen: next }
  const arrivals = plants.filter((p) => !seen.has(p.sessionId) && p.memberId !== selfId)
    .sort((a, b) => a.at - b.at || (a.sessionId < b.sessionId ? -1 : 1))
  return { arrivals, seen: new Set([...seen, ...next]) }
}

/** Plain HUD copy: "Sam grew a tree, 50 min". */
export const arrivalText = (p: TeamPlantIn): string => `${p.displayName} grew a ${p.species ?? speciesFor(p.minutes)}, ${Math.round(p.minutes)} min`
