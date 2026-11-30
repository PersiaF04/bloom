import type { Session } from '../contracts'
import { DEMO_LABEL, withoutDemo } from '../garden/samples'
import { computeStats } from '../garden/stats'
import './log.css'

export interface StatsBarProps { sessions: Session[]; now: number }

/** HUD counters. Sample sessions are dropped first so they never inflate earned stats. */
export function StatsBar({ sessions, now }: StatsBarProps) {
  const earned = withoutDemo(sessions)
  const stats = computeStats(earned, now)
  const sample = sessions.length > 0 && earned.length === 0
  return (
    <section className="hud-stats" aria-label="Garden stats">
      <dl>
        <div><dt>Sessions</dt><dd>{stats.count}</dd></div>
        <div><dt>Total focus</dt><dd>{stats.totalMinutes} min</dd></div>
        <div><dt>Streak</dt><dd>{stats.streak} {stats.streak === 1 ? 'day' : 'days'}</dd></div>
      </dl>
      {sample && <p className="hud-note">{DEMO_LABEL}</p>}
    </section>
  )
}
