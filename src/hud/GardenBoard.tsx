import { useState, type ReactNode } from 'react'
import type { Session } from '../contracts'
import type { AbandonedAttempt, GardenSelection } from '../wave2/contracts'
import { GardenViewport } from '../garden/GardenViewport'
import { demoSessions, withoutDemo } from '../garden/samples'
import { SessionLog } from './SessionLog'
import { StatsBar } from './StatsBar'
import { WeekGrid } from './WeekGrid'
import './layout.css'

export interface ViewportSlotProps extends GardenSelection { sessions: Session[]; abandoned: AbandonedAttempt[] }

export interface GardenBoardProps {
  /** Earned sessions only; the board adds the labelled sample garden while this is empty. */
  sessions: Session[]
  abandoned?: AbandonedAttempt[]
  now: number
  heading?: ReactNode
  /** Brand mark at the start of the top bar. */
  brand?: ReactNode
  /** The seed tray (timer) under the island: the screen's one primary action. */
  tray?: ReactNode
  /** Swap the island renderer; it receives the shared selection. */
  renderViewport?: (p: ViewportSlotProps) => ReactNode
}

const defaultViewport = ({ sessions, abandoned }: ViewportSlotProps) => <GardenViewport sessions={sessions} abandoned={abandoned} />

/** The garden HUD: stat chips on top, island dominant with the tray under it, session log beside it, week grid below. */
export function GardenBoard({ sessions, abandoned = [], now, heading = 'Focus for 25 minutes. Plant something.', brand, tray, renderViewport = defaultViewport }: GardenBoardProps) {
  const earned = withoutDemo(sessions)
  const shown = earned.length > 0 ? earned : demoSessions
  const [picked, setPicked] = useState<string | null>(null)
  const selectedId = shown.some((s) => s.id === picked) ? picked : null
  const selection = { selectedId, onSelect: setPicked }
  return (
    <div className="gb">
      <header className="gb-top">
        <div className="gb-brand">{brand ?? 'Bloom'}</div>
        <StatsBar sessions={shown} now={now} />
      </header>
      <div className="gb-board">
        <section className="gb-field" aria-labelledby="gb-h">
          <h1 id="gb-h">{heading}</h1>
          <div className="gb-stage">{renderViewport({ sessions: shown, abandoned, ...selection })}</div>
          {tray && <div className="gb-tray">{tray}</div>}
        </section>
        <aside className="gb-log">
          <h2 aria-hidden="true">Session log</h2>
          <SessionLog sessions={shown} {...selection} />
        </aside>
      </div>
      <WeekGrid sessions={shown} abandoned={abandoned} now={now} />
    </div>
  )
}
