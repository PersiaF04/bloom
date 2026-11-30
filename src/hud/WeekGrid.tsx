import type { Session } from '../contracts'
import { DEMO_LABEL, isDemoSession } from '../garden/samples'
import type { AbandonedAttempt } from '../wave2/contracts'
import { BANDS, buildWeek } from './week'
import './week.css'

export interface WeekGridProps { sessions: Session[]; abandoned?: AbandonedAttempt[]; now: number }

const dayFmt = (ms: number) => new Date(ms).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' })
const longFmt = (ms: number) => new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })

export function WeekGrid({ sessions, abandoned = [], now }: WeekGridProps) {
  const sample = sessions.length > 0 && sessions.every(isDemoSession)
  const real = sample ? [] : sessions.filter((s) => !isDemoSession(s))
  const week = buildWeek(sample ? sessions : real, abandoned, now)
  const empty = week.cells.every((c) => !c.done.length && !c.abandoned.length)
  return (
    <section className="week" aria-labelledby="weekh">
      <div>
        <h2 id="weekh">Your week, as a garden bed.</h2>
        {sample && <p className="week-note">{DEMO_LABEL}</p>}
        <p>{sample ? 'Sample week.' : `${week.earnedMinutes} min earned this week.`} {week.abandonedCount > 0 && `${week.abandonedCount} abandoned, not counted.`}</p>
        {empty && <p className="week-empty">Nothing this week yet. Finish a session and it lands in its part of the day.</p>}
      </div>
      <table className="week-grid">
        <caption className="vh">Sessions by day and time of day, {longFmt(week.days[0])} to {longFmt(week.days[6])}</caption>
        <thead><tr><td />{week.days.map((d) => <th key={d} scope="col">{dayFmt(d)}</th>)}</tr></thead>
        <tbody>
          {BANDS.map((band) => (
            <tr key={band}>
              <th scope="row">{band}</th>
              {week.days.map((d) => {
                const c = week.cells.find((x) => x.day === d && x.band === band)!
                const label = c.done.length + c.abandoned.length
                  ? `${c.done.length} finished, ${c.done.reduce((m, s) => m + s.minutes, 0)} min; ${c.abandoned.length} abandoned` : 'none'
                return (
                  <td key={d} className={c.done.length ? 'has' : undefined} aria-label={`${band}, ${dayFmt(d)}: ${label}`}>
                    {c.done.map((s) => <i key={s.id} className="dot" title={`${s.minutes} min`} />)}
                    {c.abandoned.map((a) => <i key={a.id} className="dot wilt" title="Abandoned" />)}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
