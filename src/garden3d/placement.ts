import type { Session } from '../contracts'
import type { Placement } from '../wave2/contracts'
import { hashId } from './spec'

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))
/** Island radius (world units) the slots fill. */
export const ISLAND_RADIUS = 4
const STEP = 0.9

const round = (n: number) => Math.round(n * 1000) / 1000

/** Slot for pin N (1-based): a sunflower spiral, so slot N never depends on any other session. */
export function slotFor(pin: number, id: string): Placement {
  const r = Math.min(ISLAND_RADIUS, STEP * Math.sqrt(pin))
  const a = pin * GOLDEN_ANGLE
  const rotation = ((hashId(id) % 628) / 100) // 0..6.27 rad
  return { sessionId: id, x: round(r * Math.cos(a)), z: round(r * Math.sin(a)), rotation, pin }
}

/**
 * Keeps every placement in `prev` whose session still exists, then gives each new session (oldest first, id as
 * tiebreak) the next free pin. Appending sessions never moves an existing plant.
 */
export function placeSessions(sessions: Session[], prev: Placement[]): Placement[] {
  const ids = new Set(sessions.map((s) => s.id))
  const kept = prev.filter((p) => ids.has(p.sessionId))
  const have = new Set(kept.map((p) => p.sessionId))
  let pin = kept.reduce((m, p) => Math.max(m, p.pin), 0)
  const fresh = sessions
    .filter((s) => !have.has(s.id))
    .sort((a, b) => a.startedAt - b.startedAt || (a.id < b.id ? -1 : 1))
  return [...kept, ...fresh.map((s) => slotFor(++pin, s.id))]
}
