import { useRef, useState, type ReactNode } from 'react'
import type { Session, TimerState } from '../contracts'
import { FocusScreen } from '../focus/FocusScreen'
import { GardenViewport } from '../garden/GardenViewport'
import { useGardenMode } from '../garden3d/useGardenMode'
import { SessionLog } from '../hud/SessionLog'
import { WeekGrid } from '../hud/WeekGrid'
import { CoachMark, ReplayTourButton, useTour } from '../onboarding/CoachMark'
import { SAMPLE_LABEL } from '../onboarding/tour'
import { generatePlantSpec } from '../plants/generate'
import { Hud } from '../progression/Hud'
import { SettingsPanel } from '../settings/SettingsPanel'
import { ReplayBar } from './replay/ReplayBar'
import { WorldProvider } from './context'
import type { WorldModel, WorldPlant } from './contracts'
import { useWorldSession, type WorldSessionOptions } from './useWorldSession'
import './screen.css'
/** viewport: world renderer (default garden viewport), reads useWorld(); share: slot for a later share/record control. */
export interface WorldScreenProps extends Pick<WorldSessionOptions, 'now' | 'audio' | 'tickMs'> { debug?: boolean; viewport?: (sessions: Session[]) => ReactNode; share?: ReactNode }
const TRAY_SPEC = generatePlantSpec(1, 25, 12) // the embedded tray draws no pot, but FocusScreen wants a spec
const asSession = (p: WorldPlant): Session => ({ id: p.id, minutes: p.minutes, startedAt: p.at - p.minutes * 6e4, finishedAt: p.at, seed: p.spec.spec.seed })
const timerOf = ({ active: a }: WorldModel): TimerState => a ? { status: a.status, minutes: a.durationMs / 6e4, startedAt: a.startedAt, elapsed: a.progress * a.durationMs }
  : { status: 'idle', minutes: 25, startedAt: null, elapsed: 0 }

/** Product screen. Import/reset bumps the key so the session re-reads storage (the hook's declared remount). */
export function WorldScreen(props: WorldScreenProps) {
  const [key, setKey] = useState(0)
  return <Screen key={key} {...props} remount={() => setKey((k) => k + 1)} />
}
function Screen({ debug = false, viewport, share, remount, ...opts }: WorldScreenProps & { remount(): void }) {
  const task = useRef(''), s = useWorldSession({ ...opts, debug, remount, task: () => task.current })
  const mode = useGardenMode()
  const [settings, setSettings] = useState(false), tour = useTour()
  const { model, selection, replay } = s
  const shown = model.plants.filter((p) => p.kind === 'session' || p.kind === 'sample').map(asSession)
  const stable = useRef(shown) // the HUD never sees the time-lapse, so a replay cannot toast or recount
  if (!replay.active) stable.current = shown
  const names = Object.fromEntries(model.plants.map((p) => [p.id, p.task]))
  return (
    <WorldProvider value={s}>
      <div className="ws">
        <header className="ws-top">
          <p className="ws-brand">Bloom</p>
          <Hud sessions={model.sample ? [] : stable.current} now={model.now} />
          <nav className="ws-tools" aria-label="World tools">
            <button type="button" data-testid="world-home" onClick={() => s.handle.current?.home()}>Home view</button>
            {share && <div data-testid="share-slot">{share}</div>}
            <ReplayTourButton onClick={tour.replay} />
            <button type="button" aria-haspopup="dialog" aria-expanded={settings} onClick={() => setSettings(true)}>Settings</button>
          </nav>
        </header>
        <main className="ws-board">
          <section className="ws-field" aria-labelledby="ws-h">
            <h1 id="ws-h" className="sr-only">Your garden world</h1>
            {model.sample && <p role="note" className="ws-sample">{SAMPLE_LABEL}</p>}
            <div className="ws-stage">{viewport ? viewport(shown) : <GardenViewport sessions={shown} world={model} selection={selection} onReady={(h) => { s.handle.current = h }} />}</div>
            <div className="ws-replay"><ReplayBar replay={replay} disabled={model.active !== null} /></div>
            <div className="ws-tray" data-active={model.active ? '' : undefined}><FocusScreen embedded debug={debug} state={timerOf(model)} spec={TRAY_SPEC} durationMs={model.active?.durationMs}
              onStart={s.start} onCancel={s.giveUp} onTaskChange={(t) => { task.current = t }} /></div>
          </section>
          <aside className="ws-side">
            <SessionLog sessions={shown} tasks={names} selectedId={selection.selectedId} onSelect={(id) => selection.select(id, 'list')} />
            <details className="ws-week"><summary>This week</summary><WeekGrid sessions={stable.current} now={model.now} /></details>
          </aside>
        </main>
        <CoachMark tour={tour} />
        <SettingsPanel open={settings} onClose={() => setSettings(false)} onChanged={s.refresh} view={mode.mode} onView={mode.setPreferred} />
      </div>
    </WorldProvider>
  )
}
