import { useId, useState } from 'react'
import type { KeyboardEvent } from 'react'
import type { GardenSelection } from '../wave2/contracts'
import type { Session } from '../contracts'
import { DEMO_LABEL, isDemoSession } from '../garden/samples'
import './log.css'

export interface SessionLogProps extends GardenSelection { sessions: Session[]; defaultOpen?: boolean }

const fmt = (ms: number) => new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

export function SessionLog({ sessions, selectedId, onSelect, defaultOpen = true }: SessionLogProps) {
  const [open, setOpen] = useState(defaultOpen)
  const panel = useId()
  const sample = sessions.length > 0 && sessions.every(isDemoSession)

  const onKey = (e: KeyboardEvent<HTMLOListElement>) => {
    const items = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('button'))
    const i = items.indexOf(document.activeElement as HTMLButtonElement)
    const next = e.key === 'ArrowDown' ? i + 1 : e.key === 'ArrowUp' ? i - 1 : -1
    if (next >= 0 && next < items.length) { e.preventDefault(); items[next].focus() }
  }

  return (
    <section className="hud-log" aria-label="Session log">
      <button type="button" className="hud-toggle" aria-expanded={open} aria-controls={panel} onClick={() => setOpen(!open)}>
        Session log ({sessions.length})
      </button>
      <div id={panel} hidden={!open}>
        {sample && <p className="hud-note">{DEMO_LABEL}</p>}
        {sessions.length === 0 ? (
          <p className="hud-empty">No sessions yet. Finish a focus session and your first plant lands here.</p>
        ) : (
          <ol onKeyDown={onKey}>
            {sessions.map((s, i) => (
              <li key={s.id}>
                <button type="button" aria-pressed={s.id === selectedId} onClick={() => onSelect(s.id === selectedId ? null : s.id)}>
                  <span className="hud-pin">{i + 1}</span>
                  <span>{fmt(s.finishedAt)}</span>
                  <strong>{s.minutes} min</strong>
                </button>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  )
}
