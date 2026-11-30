import type { GardenProps, Session } from '../contracts'
import { Button } from '../ui/Button'
import { Panel } from '../ui/Panel'
import { Plant } from '../plants/Plant'
import { generatePlantSpec, hourOf } from '../plants/generate'
import { DEMO_LABEL, demoSessions, withoutDemo } from './samples'
import { computeStats } from './stats'

export interface GardenScreenProps extends GardenProps {
  now?: number
  /** First run with nothing earned: show the labelled demo plants. */
  firstRun?: boolean
  onShare: () => void
}

const when = (ms: number) => new Date(ms).toLocaleDateString(undefined, { dateStyle: 'medium' })

/** Responsive plant grid; each plant is keyboard-focusable and reveals date and duration on hover/focus/tap. */
export function GardenPreview({ sessions }: GardenProps) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] gap-4 list-none p-0">
      {sessions.map((s: Session) => {
        const detail = `${when(s.finishedAt)} · ${s.minutes} min`
        return (
          <li key={s.id} tabIndex={0} aria-label={`Plant, ${detail}`} title={detail}
            className="group flex flex-col items-center focus-visible:outline-2">
            <Plant spec={generatePlantSpec(s.seed, s.minutes, hourOf(s.startedAt))} size={112} />
            <span className="text-sm opacity-70 group-hover:opacity-100 group-focus:opacity-100 group-active:opacity-100">{detail}</span>
          </li>
        )
      })}
    </ul>
  )
}

export function GardenScreen({ sessions, now = Date.now(), firstRun = false, onShare }: GardenScreenProps) {
  const earned = withoutDemo(sessions)
  const demo = firstRun && earned.length === 0
  const shown = demo ? demoSessions : sessions
  const stats = computeStats(earned, now)
  return (
    <Panel tone="meadow" className="p-6 flex flex-col gap-6" aria-label="Your garden">
      <h1 className="text-2xl font-semibold">Your garden</h1>
      {demo && <p role="note" data-demo="true">{DEMO_LABEL}</p>}
      {shown.length === 0 ? (
        <p>Your garden is empty. Finish a focus session and your first plant will grow here.</p>
      ) : (
        <GardenPreview sessions={shown} />
      )}
      <dl className="grid grid-cols-3 gap-4" aria-label="Garden stats">
        <div><dt>Sessions</dt><dd>{stats.count}</dd></div>
        <div><dt>Total focus</dt><dd>{stats.totalMinutes} min</dd></div>
        <div><dt>Current streak</dt><dd>{stats.streak} {stats.streak === 1 ? 'day' : 'days'}</dd></div>
      </dl>
      <Button onClick={onShare}>Share my garden</Button>
    </Panel>
  )
}
