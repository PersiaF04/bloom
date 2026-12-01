import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { Session, TimerProps } from '../contracts'
import { FocusScreen } from '../focus/FocusScreen'
import { GardenViewport } from '../garden/GardenViewport'
import { useGardenMode } from '../garden3d/useGardenMode'
import { SessionLog } from '../hud/SessionLog'
import { WeekGrid } from '../hud/WeekGrid'
import { CoachMark, ReplayTourButton, useTour } from '../onboarding/CoachMark'
import { SAMPLE_LABEL } from '../onboarding/tour'
import { generatePlantSpec } from '../plants/generate'
import { SettingsPanel } from '../settings/SettingsPanel'
import { TeamDialog, inviteCodeFromUrl } from '../team/ui/TeamDialog'
import { TeamToasts } from '../team/ui/TeamToasts'
import { TeamToggle } from '../team/ui/TeamToggle'
import { useTeam } from '../team/useTeam'
import { ReplayBar } from './replay/ReplayBar'
import { TeamBanners } from './team/TeamIsland'
import { useTeamWorld } from './team/useTeamWorld'
import { WorldProvider } from './context'
import type { WorldPlant } from './contracts'
import type { WorldSession } from './useWorldSession'
import { useHudInsets } from './useHudInsets'
import './screen.css'

/** world: the one session owned by Root (a running session survives route changes). nav: main navigation for the top bar.
 *  viewport: world renderer (default garden viewport), reads useWorld(); share: slot for a later share/record control. */
export interface WorldScreenProps { world: WorldSession; debug?: boolean; nav?: ReactNode; onTaskChange?: (task: string) => void; viewport?: (sessions: Session[]) => ReactNode; share?: ReactNode }
const asSession = (p: WorldPlant): Session => ({ id: p.id, minutes: p.minutes, startedAt: p.at - p.minutes * 6e4, finishedAt: p.at, seed: p.spec.spec.seed })
const hm = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`)
/** The floating log starts open on desktop and closed on phones, where it would cover the island. */
const wideScreen = () => typeof window === 'undefined' || !window.matchMedia || window.matchMedia('(min-width: 901px)').matches
const when = (ms: number) => new Date(ms).toLocaleDateString(undefined, { dateStyle: 'medium' })

/** HUD chips counted from earned sessions only (the model's progression never counts samples). */
function Chips({ world }: { world: WorldSession }) {
  const { progression: p, sample } = world.model
  const plants = world.model.plants.filter((x) => x.kind === 'session').length
  const chips: [string, string][] = [[String(plants), plants === 1 ? 'plant' : 'plants'], [hm(p.minutes), 'focused'],
    [String(p.streak), 'day streak'], [`Level ${p.level}`, p.next ? `next: ${p.next.label}` : 'max level']]
  return (
    <ul className="ws-chips" aria-label="Garden stats">
      {chips.map(([v, l]) => <li key={l}><strong>{v}</strong> <span>{l}</span></li>)}
      {sample && <li className="ws-sample">Sample garden</li>}
    </ul>
  )
}
/** Keyboard and screen-reader mirror of the earned plants; focusing one selects it in the world. */
function PlantList({ world }: { world: WorldSession }) {
  return (
    <ul className="ws-plants" aria-label="Plants on your island">
      {world.sessions.map((s) => (
        <li key={s.id} tabIndex={0} aria-label={`Plant, ${when(s.finishedAt)} · ${s.minutes} min`}
          onFocus={() => world.selection.select(s.id, 'keyboard')}>{when(s.finishedAt)} · {s.minutes} min</li>
      ))}
    </ul>
  )
}

/** Product screen: full world, game HUD, session log, replay, settings and the first-run tour around the seed tray. */
export function WorldScreen({ world: s, debug = false, nav, onTaskChange, viewport, share }: WorldScreenProps) {
  const mode = useGardenMode()
  const root = useRef<HTMLDivElement>(null), insets = useHudInsets(root)
  const [settings, setSettings] = useState(false), tour = useTour(), [logOpen] = useState(wideScreen), [menu, setMenu] = useState(false)
  const hud = { '--hud-top': `${insets.top}px`, '--hud-bottom': `${insets.bottom}px` } as CSSProperties
  const { model, selection, replay, state } = s
  const spec = useMemo(() => generatePlantSpec(state.startedAt ?? 0, state.minutes || 25, 12), [state.startedAt, state.minutes])
  const shown = model.plants.filter((p) => p.kind === 'session' || p.kind === 'sample').map(asSession)
  const stable = useRef(shown) // the week grid never sees the time-lapse, so a replay cannot recount
  if (!replay.active) stable.current = shown
  const names = Object.fromEntries(model.plants.map((p) => [p.id, p.task]))
  const up = s.levelUp
  // Team island: only earned sessions are shared; the toggle swaps the stage to the team world model.
  const earned = useMemo(() => model.plants.filter((p) => p.kind === 'session').map(asSession), [model.plants])
  const team = useTeam({ sessions: earned, taskFor: (id) => names[id] })
  const [teamOpen, setTeamOpen] = useState(() => !!inviteCodeFromUrl()), [teamView, setTeamView] = useState(false)
  const teamWorld = useTeamWorld(model, team.members, team.plants), showTeam = teamView && !!team.membership
  useEffect(() => { // after the bloom, glide back so the new plant is seen on the whole island
    if (state.status !== 'done') return
    const t = setTimeout(() => s.handle.current?.home(), 1800)
    return () => clearTimeout(t)
  }, [state.status, s.handle])
  useEffect(() => { // switching islands reframes the camera on the one now shown
    const t = setTimeout(() => s.handle.current?.home(), 50)
    return () => clearTimeout(t)
  }, [showTeam, s.handle])
  return (
    <WorldProvider value={s}>
      <div ref={root} className="ws" style={insets.top || insets.bottom ? hud : undefined} data-testid="world-screen" data-status={state.status} data-team={showTeam ? '' : undefined}>
        <header className="ws-top">
          <p className="ws-brand">Bloom</p>
          {nav}
          <Chips world={s} />
          {/* Phones fold the tools into a menu (CSS hides the button on desktop); picking a tool closes it. */}
          <button type="button" className="ws-menu" aria-expanded={menu} aria-controls="ws-tools" onClick={() => setMenu(!menu)}>Menu</button>
          <div id="ws-tools" className="ws-tools" role="group" aria-label="World tools" data-open={menu ? '' : undefined}
            onClick={(e) => { if ((e.target as HTMLElement).closest('button')) setMenu(false) }} onKeyDown={(e) => { if (e.key === 'Escape') setMenu(false) }}>
            <button type="button" data-testid="world-home" onClick={() => s.handle.current?.home()}>Home view</button>
            {share && <div data-testid="share-slot">{share}</div>}
            <ReplayTourButton onClick={tour.replay} />
            {team.membership && <TeamToggle team={showTeam} onChange={setTeamView} />}
            <button type="button" aria-haspopup="dialog" aria-expanded={teamOpen} onClick={() => setTeamOpen(true)}>{team.membership ? 'Team members' : 'Team island'}</button>
            <button type="button" aria-haspopup="dialog" aria-expanded={settings} onClick={() => setSettings(true)}>Settings</button>
          </div>
        </header>
        {up && (
          <div role="status" className="ws-toast">
            <p>Level {up.to}: {up.unlocked.map((u) => u.label).join(', ') || 'new tile'} unlocked</p>
            <button type="button" onClick={s.dismissLevelUp}>Nice</button>
          </div>
        )}
        <main className="ws-board">
          <section className="ws-field" aria-labelledby="ws-h">
            <h1 id="ws-h" className="sr-only">Grow your island, one session at a time.</h1>
            {model.sample && !showTeam && <p role="note" className="ws-sample">{SAMPLE_LABEL}</p>}
            <div className="ws-stage">{viewport ? viewport(shown) : <GardenViewport sessions={shown} world={showTeam ? teamWorld.model : model} layers={showTeam ? <TeamBanners districts={teamWorld.layout.districts} /> : undefined} selection={selection} onReady={(h) => { s.handle.current = h }} insets={insets} />}</div>
            {mode.mode !== '2d' && <PlantList world={s} />}
            <div className="ws-replay"><ReplayBar replay={replay} disabled={model.active !== null} /></div>
          </section>
          <div className="ws-tray" data-active={model.active ? '' : undefined}>
            <FocusScreen embedded debug={debug} state={state} spec={spec} durationMs={s.durationMs || undefined}
              onStart={((m: number) => s.start(m)) as TimerProps['onStart']} onCancel={s.giveUp} onTaskChange={onTaskChange} />
          </div>
          <aside className="ws-side">
            <SessionLog defaultOpen={logOpen} sessions={shown} tasks={names} selectedId={selection.selectedId} onSelect={(id) => selection.select(id, 'list')} />
            <details className="ws-week"><summary>This week</summary><WeekGrid sessions={stable.current} now={model.now} /></details>
          </aside>
        </main>
        <CoachMark tour={tour} />
        <SettingsPanel open={settings} onClose={() => setSettings(false)} onChanged={s.refresh} view={mode.mode} onView={mode.setPreferred} />
        <TeamDialog open={teamOpen} onClose={() => setTeamOpen(false)} team={team} now={model.now} />
        {/* Mounted only once live, so the first poll primes the toasts instead of replaying everyone's history. */}
        {team.membership && team.status === 'live' && <TeamToasts plants={team.plants} selfId={team.membership.memberId} />}
      </div>
    </WorldProvider>
  )
}
