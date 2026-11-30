import type { Session } from '../contracts'
import type { AbandonedAttempt } from '../wave2/contracts'
export const BANDS = ['Morning', 'Afternoon', 'Evening', 'Night'] as const
export type Band = (typeof BANDS)[number]
export interface WeekCell { day: number; band: Band; done: Session[]; abandoned: AbandonedAttempt[] }
export interface Week { start: number; days: number[]; cells: WeekCell[]; earnedMinutes: number; abandonedCount: number }
/** Local-time band of an epoch ms: morning 5-11, afternoon 11-17, evening 17-22, night 22-5. */
export function bandOf(ms: number): Band {
  const h = new Date(ms).getHours()
  return h >= 5 && h < 11 ? 'Morning' : h >= 11 && h < 17 ? 'Afternoon' : h >= 17 && h < 22 ? 'Evening' : 'Night'
}
/** Local midnight of the Monday that starts the week containing `ms`. */
export function weekStart(ms: number): number {
  const d = new Date(ms)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)).getTime()
}
/** Group by local calendar day (of start) and band. Only `done` counts toward earnedMinutes. */
export function buildWeek(done: Session[], abandoned: AbandonedAttempt[], now: number): Week {
  const start = weekStart(now)
  const s = new Date(start)
  const days = Array.from({ length: 7 }, (_, i) => new Date(s.getFullYear(), s.getMonth(), s.getDate() + i).getTime())
  const cells: WeekCell[] = days.flatMap((day) => BANDS.map((band) => ({ day, band, done: [] as Session[], abandoned: [] as AbandonedAttempt[] })))
  const find = (at: number) => {
    const d = new Date(at)
    const day = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
    return cells.find((c) => c.day === day && c.band === bandOf(at))
  }
  for (const x of done) find(x.startedAt)?.done.push(x)
  for (const a of abandoned) find(a.startedAt)?.abandoned.push(a)
  return {
    start, days, cells,
    earnedMinutes: cells.reduce((t, c) => t + c.done.reduce((m, x) => m + x.minutes, 0), 0),
    abandonedCount: cells.reduce((t, c) => t + c.abandoned.length, 0),
  }
}
