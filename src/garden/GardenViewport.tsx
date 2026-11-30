import { lazy, Suspense, useMemo, useState, type ComponentType } from 'react'
import type { AbandonedAttempt, IslandProps, GardenMode } from '../wave2/contracts'
import type { Session } from '../contracts'
import { plant3dSpec } from '../garden3d/spec'
import { placeSessions } from '../garden3d/placement'
import { useGardenMode, type GardenModeState } from '../garden3d/useGardenMode'
import { GardenBoundary } from './GardenBoundary'
import { GardenPreview } from './GardenScreen'
import './viewport.css'

type Renderer = ComponentType<IslandProps>
/** The only reference to the Three code: a dynamic import, so it stays in its own chunk. */
const loadGarden3D = (): Promise<{ default: Renderer }> => import('../garden3d/Garden3D')

export interface GardenViewportProps {
  sessions: Session[]
  abandoned?: AbandonedAttempt[]
  /** Test seams: a mode decision and a renderer loader. */
  mode?: Pick<GardenModeState, 'mode' | 'message' | 'setPreferred'>
  loadRenderer?: () => Promise<{ default: Renderer }>
}

const when = (ms: number) => new Date(ms).toLocaleDateString(undefined, { dateStyle: 'medium' })

function Stage({ sessions, load }: { sessions: Session[]; load: GardenViewportProps['loadRenderer'] }) {
  const Garden = useMemo(() => lazy(load ?? loadGarden3D), [load])
  const [selectedId, setSelected] = useState<string | null>(null)
  const plants = useMemo(() => sessions.map(plant3dSpec), [sessions])
  const placements = useMemo(() => placeSessions(sessions, []), [sessions])
  return (
    <Suspense fallback={<p role="status" className="gv-stage gv-loading">Growing your 3D garden…</p>}>
      <Garden plants={plants} placements={placements} reducedMotion={false} selectedId={selectedId} onSelect={setSelected} />
    </Suspense>
  )
}

/** 2D/3D garden with a remembered toggle; 3D loads lazily and any failure drops back to the 2D garden. */
export function GardenViewport({ sessions, abandoned = [], mode, loadRenderer }: GardenViewportProps) {
  const live = useGardenMode()
  const { mode: effective, message, setPreferred } = mode ?? live
  const [failed, setFailed] = useState(false)
  const [lost, setLost] = useState(0)
  const show3d = effective === '3d' && !failed
  const choose = (m: GardenMode) => { setFailed(false); setLost((n) => n + 1); setPreferred(m) }
  const flat = <GardenPreview sessions={sessions} />
  return (
    <section aria-label="Garden view" className="flex flex-col gap-4">
      <div className="gv-toggle" role="group" aria-label="Garden view" data-testid="garden-toggle">
        {(['2d', '3d'] as const).map((m) => (
          <button key={m} type="button" aria-pressed={effective === m && (m === '2d' || !failed)} onClick={() => choose(m)}>{m.toUpperCase()}</button>
        ))}
      </div>
      {failed && <p role="status" className="gv-note">The 3D garden could not start, so here is the 2D garden.</p>}
      {!failed && message && <p className="gv-note">{message}</p>}
      {show3d ? (
        <div data-testid="island" ref={(el) => el?.addEventListener('webglcontextlost', () => setFailed(true), { capture: true, once: true })}>
          <GardenBoundary key={lost} onFail={() => setFailed(true)} fallback={flat}>
            <Stage sessions={sessions} load={loadRenderer} />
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
