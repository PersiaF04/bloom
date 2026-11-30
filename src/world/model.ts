import type { Session } from '../contracts'
import { plant3dSpec } from '../garden3d/spec'
import { decorationsUnlocked, progressionFor } from '../progression/model'
import { taskNameFor } from '../focus/taskMetadata'
import type { AbandonedAttempt } from '../wave2/contracts'
import type { ActiveFocus, Decoration, District, LayoutItem, PlantKind, TaskNames, WorldLayout, WorldModel, WorldPlant } from './contracts'
import { attemptGrowth, liveGrowth, liveProgress, pastAttempts, pastSessions, sessionGrowth } from './growth'
import { layoutWorld } from './layout'

export interface LiveInput { id: string; status: 'running' | 'paused'; startedAt: number; durationMs: number; elapsedMs: number; seed: number }
export interface WorldInput {
  sessions: Session[]; attempts: AbandonedAttempt[]; names: TaskNames; active: LiveInput | null; now: number
  /** Sample sessions are shown but never earned. */
  sample: boolean
  /** Previous layout: keeps every slot where it was (live -> earned handoff stays on its tile). */
  prev?: WorldLayout
  /** Time-lapse clock: plants after it are hidden and growth is evaluated at it. Layout still holds every slot. */
  replay?: number
}
/** WorldModel plus the layout to feed back as `prev` on the next build. */
export type BuiltWorld = WorldModel & { layout: WorldLayout }

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`

/** Path, fence and lantern stand in the gaps between districts; the pond sits beside the newest one. */
function decorate(kinds: string[], districts: District[]): Decoration[] {
  const out: Decoration[] = []
  districts.forEach((d, i) => kinds.forEach((kind, k) => {
    if (kind === 'pond') { if (i === districts.length - 1) out.push({ id: 'pond', kind: 'pond', x: d.bounds.maxX + 2, z: (d.bounds.minZ + d.bounds.maxZ) / 2, rotation: 0 }); return }
    if (i === 0) return
    for (let z = d.bounds.minZ; z < d.bounds.maxZ; z++) out.push({ id: `${kind}-${d.week}-${z}`, kind: kind as Decoration['kind'], x: d.bounds.minX - 1 + (k - 1) * 0.3, z: z + 0.5, rotation: 0 })
  }))
  return out
}

export function buildWorld(input: WorldInput): BuiltWorld {
  const { names, active, now, sample, prev } = input
  const sessions = pastSessions(input.sessions, now), attempts = pastAttempts(input.attempts, now)
  const taken = new Set([...sessions, ...attempts].map((x) => x.id))
  const live = active && !taken.has(active.id) ? active : null // finished/abandoned id wins: never a duplicate plant
  const items: LayoutItem[] = [
    ...sessions.map((s) => ({ id: s.id, at: s.finishedAt, kind: 'session' as const })),
    ...attempts.map((a) => ({ id: a.id, at: a.abandonedAt, kind: 'attempt' as const })),
    ...(live ? [{ id: live.id, at: live.startedAt, kind: 'attempt' as const }] : []), // reserved tile, kept after handoff
  ]
  const layout = layoutWorld(items, prev, now)
  const slotOf = new Map(layout.slots.map((s) => [s.id, s]))
  const t = Math.min(input.replay ?? now, now)
  const task = (id: string) => taskNameFor(id, names)
  const make = (id: string, kind: PlantKind, s: Session, at: number, growth: WorldPlant['growth']): WorldPlant =>
    ({ id, kind, spec: plant3dSpec(s), slot: slotOf.get(id)!, growth, at, minutes: s.minutes, task: task(id) })
  const plants: WorldPlant[] = [
    ...sessions.filter((s) => s.finishedAt <= t).map((s) => make(s.id, sample ? 'sample' : 'session', s, s.finishedAt, sessionGrowth(s, t))),
    ...attempts.flatMap((a) => {
      const g = attemptGrowth(a, t)
      return g ? [make(a.id, 'attempt', { id: a.id, minutes: a.plannedMinutes, startedAt: a.startedAt, finishedAt: a.abandonedAt, seed: a.seed }, a.abandonedAt, g)] : []
    }),
  ]
  let focus: ActiveFocus | null = null
  if (live && input.replay === undefined) {
    const progress = liveProgress(live.elapsedMs, live.durationMs), slot = slotOf.get(live.id)!
    focus = { id: live.id, status: live.status, startedAt: live.startedAt, durationMs: live.durationMs, progress, slot, task: task(live.id) }
    plants.push(make(live.id, 'live', { id: live.id, minutes: live.durationMs / 6e4, startedAt: live.startedAt, finishedAt: live.startedAt + live.durationMs, seed: live.seed }, live.startedAt, liveGrowth(progress)))
  }
  const progression = progressionFor(sample ? [] : sessions, now) // samples and attempts never earn
  const shown = plants.filter((p) => p.kind !== 'live').length
  const summary = `${sample ? 'Sample garden: ' : ''}${plural(shown, 'plant')} across ${plural(layout.districts.length, 'week')}, level ${progression.level}, ${Math.round(progression.minutes)} minutes focused${focus ? '; a plant is growing now' : ''}.`
  return { plants, districts: layout.districts, decorations: decorate(decorationsUnlocked(progression), layout.districts), bounds: layout.bounds, home: layout.home, active: focus, progression, sample, summary, now, layout }
}
