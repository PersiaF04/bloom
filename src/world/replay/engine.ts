import type { WorldPlant } from '../contracts'

export const REPLAY_MS = 12000 // wall time for a full empty-to-today replay

/** Clock span: just before the first plant (empty world) to now. Plants with at > clock are hidden. */
export function replayRange(plants: readonly WorldPlant[], now: number): { start: number; end: number } {
  const first = plants.reduce((m, p) => Math.min(m, p.at), now)
  return { start: Math.min(first - 1, now - 1), end: now }
}
/** Chronological reveal order, ties broken by id so it is deterministic. */
export const revealOrder = (plants: readonly WorldPlant[]): WorldPlant[] =>
  [...plants].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1))
export const visibleAt = (plants: readonly WorldPlant[], clock: number): WorldPlant[] =>
  revealOrder(plants).filter((p) => p.at <= clock)
export const clampClock = (c: number, start: number, end: number) => Math.min(end, Math.max(start, c))
export const advance = (clock: number, dtMs: number, start: number, end: number) =>
  clampClock(clock + (dtMs * (end - start)) / REPLAY_MS, start, end)
