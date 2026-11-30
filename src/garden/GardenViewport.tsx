import { lazy, Suspense, useMemo, useState, type ComponentType, type Ref } from 'react'
import type { AbandonedAttempt, IslandProps, GardenMode } from '../wave2/contracts'
import type { Session } from '../contracts'
import type { ReplayState, Selection, WorldHandle, WorldModel } from '../world/contracts'
import { usePreferences } from '../settings/preferences'
import { plant3dSpec } from '../garden3d/spec'
import { placeSessions } from '../garden3d/placement'
import { useGardenMode, type GardenModeState } from '../garden3d/useGardenMode'
import { GardenBoundary } from './GardenBoundary'
import { GardenPreview } from './GardenScreen'
import './viewport.css'

type Renderer = ComponentType<IslandProps>
/** The only reference to the Three code: a dynamic import, so it stays in its own chunk. */
const loadGarden3D = (): Promise<{ default: Renderer }> => import('../garden3d/Garden3D')

/** What the lazy WorldCanvas accepts; mirrors src/world/WorldCanvas.tsx. */
export interface WorldCanvasProps {
  world: WorldModel; reducedMotion: boolean; selection?: Selection; replay?: ReplayState; handleRef?: Ref<WorldHandle | null>
}
type WorldRenderer = ComponentType<WorldCanvasProps>
/** Separate dynamic import so Three stays out of the eager bundle. */
const loadWorldCanvas = (): Promise<{ default: WorldRenderer }> => import('../world/WorldCanvas')

export interface GardenViewportProps {
  /** Optional world mode: when `world` is given the world canvas replaces Garden3D. */
  world?: WorldModel
  selection?: Selection
  replay?: ReplayState
  handleRef?: Ref<WorldHandle | null>
  loadWorld?: () => Promise<{ default: WorldRenderer }>
  sessions: Session[]
  abandoned?: AbandonedAttempt[]
  /** Test seams: a mode decision and a renderer loader. */
  mode?: Pick<GardenModeState, 'mode' | 'message' | 'setPreferred'>
  loadRenderer?: () => Promise<{ default: Renderer }>
}

const when = (ms: number) => new Date(ms).toLocaleDateString(undefined, { dateStyle: 'medium' })

const loadingCopy = <p role="status" className="gv-stage gv-loading">Growing your 3D garden…</p>

function WorldStage({ props, reducedMotion }: { props: Pick<GardenViewportProps, 'world' | 'selection' | 'replay' | 'handleRef' | 'loadWorld'>; reducedMotion: boolean }) {
  const World = useMemo(() => lazy(props.loadWorld ?? loadWorldCanvas), [props.loadWorld])
  return (
    <Suspense fallback={loadingCopy}>
      <World world={props.world!} reducedMotion={reducedMotion} selection={props.selection} replay={props.replay} handleRef={props.handleRef} />
    </Suspense>
  )
}

function Stage({ sessions, load, reducedMotion }: { sessions: Session[]; load: GardenViewportProps['loadRenderer']; reducedMotion: boolean }) {
  const Garden = useMemo(() => lazy(load ?? loadGarden3D), [load])
  const [selectedId, setSelected] = useState<string | null>(null)
  const plants = useMemo(() => sessions.map(plant3dSpec), [sessions])
  const placements = useMemo(() => placeSessions(sessions, []), [sessions])
  return (
    <Suspense fallback={loadingCopy}>
      <Garden plants={plants} placements={placements} reducedMotion={reducedMotion} selectedId={selectedId} onSelect={setSelected} />
    </Suspense>
  )
}

/** 2D/3D garden with a remembered toggle; 3D loads lazily and any failure drops back to the 2D garden. */
export function GardenViewport({ sessions, abandoned = [], mode, loadRenderer, ...worldProps }: GardenViewportProps) {
  const { preferences } = usePreferences()
  const osReduced = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const reducedMotion = preferences.motion === 'reduced' || (preferences.motion === 'system' && osReduced)
  const { world } = worldProps
  const live = useGardenMode()
  const { mode: effective, message, setPreferred } = mode ?? live
  const [failed, setFailed] = useState(false)
  const [lost, setLost] = useState(0)
  const show3d = effective === '3d' && !failed
  const choose = (m: GardenMode) => { setFailed(false); setLost((n) => n + 1); setPreferred(m) }
  const flat = <GardenPreview sessions={sessions} />
  const failNote = 'The 3D garden could not start, so here is the 2D garden.'
  return (
    <section aria-label="Garden view" className="flex flex-col gap-4">
      <div className="gv-toggle" role="group" aria-label="Garden view" data-testid="garden-toggle">
        {(['2d', '3d'] as const).map((m) => (
          <button key={m} type="button" aria-pressed={effective === m && (m === '2d' || !failed)} onClick={() => choose(m)}>{m.toUpperCase()}</button>
        ))}
      </div>
      {failed && <p role="status" className="gv-note">{failNote}</p>}
      {world && <p className="gv-summary" data-testid="world-summary">{world.summary}</p>}
      {!failed && message && <p className="gv-note">{message}</p>}
      {show3d ? (
        <div data-testid="island" ref={(el) => el?.addEventListener('webglcontextlost', () => setFailed(true), { capture: true, once: true })}>
          <GardenBoundary key={lost} onFail={() => setFailed(true)} fallback={flat}>
            {world ? <WorldStage props={worldProps} reducedMotion={reducedMotion} /> : <Stage sessions={sessions} load={loadRenderer} reducedMotion={reducedMotion} />}
          </GardenBoundary>
        </div>
      ) : flat}
      {abandoned.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold">Abandoned stems</h2>
          <ul className="gv-abandoned">{abandoned.map((a) => <li key={a.id}>{a.plannedMinutes} min · {when(a.abandonedAt)}</li>)}</ul>
        </div>
      )}
    </section>
  )
}
