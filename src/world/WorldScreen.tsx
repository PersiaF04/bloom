import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { FocusScreen } from '../focus/FocusScreen'
import { GardenViewport } from '../garden/GardenViewport'
import { useGardenMode } from '../garden3d/useGardenMode'
import { generatePlantSpec } from '../plants/generate'
import type { TimerProps } from '../contracts'
import type { WorldSession } from './useWorldSession'
import './world-screen.css'

export interface WorldScreenProps {
  /** The one live focus/world state, owned by Root so a running session survives route changes. */
  world: WorldSession
  debug?: boolean
  /** Main navigation, shown in the top bar. */
  nav?: ReactNode
  onTaskChange?: (task: string) => void
}

const hm = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`)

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

const when = (ms: number) => new Date(ms).toLocaleDateString(undefined, { dateStyle: 'medium' })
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

/** Px of the world canvas covered by the HUD: top bar, headline and 2D/3D toggle above; the seed tray's overlap below. */
export function hudInsets(root: HTMLElement): { top: number; bottom: number } {
  const world = root.querySelector('.ws-world')?.getBoundingClientRect(), tray = root.querySelector('.ws-tray')?.getBoundingClientRect()
  if (!world) return { top: 0, bottom: 0 }
  const above = [...root.querySelectorAll('.ws-top, .ws-title, .gv-toggle')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 1 && r.height > 1)
  const top = Math.max(0, ...above.map((r) => r.bottom - world.top + 12)) // 12px breathing room under the headline
  return { top: Math.round(top), bottom: Math.round(tray ? Math.max(0, world.bottom - tray.top) : 0) }
}
function useHudInsets() {
  const ref = useRef<HTMLDivElement>(null), [insets, setInsets] = useState({ top: 0, bottom: 0 })
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return
    const measure = () => setInsets((o) => { const n = hudInsets(el); return n.top === o.top && n.bottom === o.bottom ? o : n })
    measure(); const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    ro?.observe(el); el.querySelectorAll('.ws-top, .ws-title, .ws-tray').forEach((e) => ro?.observe(e))
    return () => ro?.disconnect()
  }, [])
  return [ref, insets] as const
}

/** Full-viewport 3D island with a DOM game HUD over it: stat chips on top, the seed tray at the bottom. */
export function WorldScreen({ world, debug = false, nav, onTaskChange }: WorldScreenProps) {
  const { model, state } = world
  const spec = useMemo(() => generatePlantSpec(state.startedAt ?? 0, state.minutes || 25, 12), [state.startedAt, state.minutes])
  const onStart = ((minutes: number) => world.start(minutes)) as TimerProps['onStart']
  const up = world.levelUp
  const listed = useGardenMode().mode === '2d' // the 2D garden already lists its plants
  const [root, insets] = useHudInsets()
  useEffect(() => { // after the bloom, glide back so the new plant is seen on the whole island
    if (state.status !== 'done') return
    const t = setTimeout(() => world.handle.current?.home(), 1800)
    return () => clearTimeout(t)
  }, [state.status, world.handle])
  return (
    <div ref={root} className="ws" data-testid="world-screen" data-status={state.status}>
      <div className="ws-world">
        <GardenViewport world={model} selection={world.selection} sessions={world.sessions} insets={insets}
          onReady={(h) => { world.handle.current = h }} />
      </div>
      <header className="ws-top">
        <div className="ws-brand"><span aria-hidden="true" className="ws-logo" />Bloom</div>
        {nav}
        <Chips world={world} />
      </header>
      <h1 className="ws-title">Grow your island, one session at a time.</h1>
      {up && (
        <div role="status" className="ws-toast">
          <p>Level {up.to}: {up.unlocked.map((u) => u.label).join(', ') || 'new tile'} unlocked</p>
          <button type="button" onClick={world.dismissLevelUp}>Nice</button>
        </div>
      )}
      {!listed && <PlantList world={world} />}
      <div className="ws-tray">
        <FocusScreen embedded state={state} onStart={onStart} onCancel={world.giveUp} spec={spec} debug={debug}
          durationMs={world.durationMs || undefined} onTaskChange={onTaskChange} />
      </div>
    </div>
  )
}
