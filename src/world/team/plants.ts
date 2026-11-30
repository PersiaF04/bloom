import { generatePlantSpec } from '../../plants/generate'
import { hashId, hourOfDay, speciesFor } from '../../garden3d/spec'
import type { Slot, WorldPlant } from '../contracts'
import { sessionGrowth } from '../growth'
import type { TeamPlantIn } from './layout'

/** A shared plant as a WorldPlant: the same deterministic spec as the owner's own island, with the shared hue on top.
 *  `task` is shown only when the member shares task names, else "Name's plant". Plants without a slot are skipped. */
export function teamWorldPlants(plants: readonly TeamPlantIn[], slots: readonly Slot[], now: number): WorldPlant[] {
  const at = new Map(slots.map((s) => [s.id, s]))
  return plants.flatMap((p) => {
    const slot = at.get(p.sessionId)
    if (!slot) return []
    const hour = hourOfDay(p.at), base = generatePlantSpec(hashId(p.sessionId), p.minutes, hour)
    const spec = { sessionId: p.sessionId, species: p.species ?? speciesFor(p.minutes), hourOfDay: hour, spec: { ...base, hue: p.hue ?? base.hue } }
    const growth = sessionGrowth({ id: p.sessionId, minutes: p.minutes, startedAt: p.at - p.minutes * 6e4, finishedAt: p.at, seed: 0 }, now)
    return [{ id: p.sessionId, kind: 'session' as const, spec, slot, growth, at: p.at, minutes: p.minutes, task: p.task ?? `${p.displayName}'s plant` }]
  })
}
