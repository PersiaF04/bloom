import type { Session } from '../contracts'

export interface GardenStats { count: number; totalMinutes: number; streak: number }

/** Local-calendar day number (days since epoch in local time, DST-safe). */
function dayNumber(ms: number): number {
  const d = new Date(ms)
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5)
}

/** Earned stats only: pass real saved sessions, never demo ones. */
export function computeStats(sessions: Session[], now: number): GardenStats {
  const days = new Set(sessions.map((s) => dayNumber(s.finishedAt)))
  const today = dayNumber(now)
  let day = days.has(today) ? today : today - 1
  let streak = 0
  while (days.has(day)) { streak++; day-- }
  return {
    count: sessions.length,
    totalMinutes: sessions.reduce((sum, s) => sum + s.minutes, 0),
    streak,
  }
}
