import type { Session } from '../contracts'
import type { AbandonedAttempt } from '../wave2/contracts'
import type { TaskNames } from './contracts'

/** Fixed "today" for fixtures: Mon 2026-11-30 18:00 local. Every fixture session finishes before it. */
export const FIXTURE_NOW = new Date(2026, 10, 30, 18).getTime()

/** n deterministic past sessions, three a day (09/13/17 h local) counting back from yesterday: 60 spans 3 weeks. */
export function worldSessions(n: number): Session[] {
  return Array.from({ length: n }, (_, i) => {
    const day = Math.floor((n - 1 - i) / 3) + 1
    const d = new Date(FIXTURE_NOW); d.setDate(d.getDate() - day); d.setHours(17 - ((n - 1 - i) % 3) * 4, 0, 0, 0)
    const minutes = [15, 25, 50, 25][i % 4]
    return { id: `w-${i + 1}`, minutes, startedAt: d.getTime(), finishedAt: d.getTime() + minutes * 6e4, seed: 7000 + i }
  })
}
export const worldAttempts = (n: number): AbandonedAttempt[] => worldSessions(n).filter((_, i) => i % 10 === 9)
  .map((s) => ({ id: `wa-${s.id}`, plannedMinutes: s.minutes, startedAt: s.startedAt + 72e5, abandonedAt: s.startedAt + 75e5, seed: s.seed }))
export const worldTaskNames = (sessions: Session[]): TaskNames => Object.fromEntries(sessions.map((s, i) => [s.id, `Task ${i + 1}`]))
export const fixtures = { empty: worldSessions(0), sixty: worldSessions(60), large: worldSessions(500) }
