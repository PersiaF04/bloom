import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import '../styles.css'
import { FocusScreen } from '../focus/FocusScreen'
import { GardenBoundary } from '../garden/GardenBoundary'
import { GardenPreview, GardenScreen } from '../garden/GardenScreen'
import { detectWebgl } from '../garden3d/policy'
import { generatePlantSpec } from '../plants/generate'
import { ShareScreen } from '../share/ShareScreen'
import { useWorldSession } from '../world/useWorldSession'
import { ErrorScreen } from './ErrorScreen'
import { WorldLoading } from './WorldLoading'

const PATHS = ['/', '/garden', '/share']
// Vite's base (e.g. /bloom/ on the harmony preview): routes are matched without it and links keep it.
const BASE = import.meta.env.BASE_URL.replace(/\/$/, '')
const stripBase = (p: string) => (BASE && p.startsWith(BASE) ? p.slice(BASE.length) || '/' : p)
const here = () => ({ path: stripBase(window.location.pathname), search: window.location.search })
/** The world screen and its HUD load as their own chunk; the 3D canvas inside it is a further lazy chunk. */
const WorldScreen = lazy(() => import('../world/WorldScreen').then((m) => ({ default: m.WorldScreen })))

function App({ onRetry }: { onRetry: () => void }) {
  const [loc, setLoc] = useState(here)
  useEffect(() => {
    const sync = () => setLoc(here())
    window.addEventListener('popstate', sync)
    return () => window.removeEventListener('popstate', sync)
  }, [])
  const go = useCallback((path: string) => {
    window.history.pushState(null, '', BASE + path + window.location.search)
    setLoc(here())
  }, [])
  const debug = new URLSearchParams(loc.search).get('debug') === '1'
  const [webgl] = useState(detectWebgl)
  // One focus/world state for every route, so a running session survives navigation.
  const task = useRef('')
  const world = useWorldSession({ debug, task: () => task.current, remount: onRetry })
  const { state, sessions } = world
  const spec = useMemo(() => generatePlantSpec(state.startedAt ?? 0, state.minutes || 25, 12), [state.startedAt, state.minutes])
  // sessions only ever holds earned data; demo plants are added inside the screens on first run.
  const firstRun = sessions.length === 0

  if (world.error && state.status !== 'running' && state.status !== 'paused') {
    return <ErrorScreen kind="storage" detail={world.error.message} onRetry={onRetry} />
  }
  const path = loc.path.length > 1 ? loc.path.replace(/\/$/, '') : loc.path
  if (!PATHS.includes(path)) return <ErrorScreen kind="notfound" onHome={() => go('/')} />
  const link = (to: string, label: string) => (
    <a href={to} onClick={(e) => { e.preventDefault(); go(to) }}>{label}</a>
  )
  const nav = <nav aria-label="Main" className="flex gap-4 p-4">{link('/', 'Timer')}{link('/garden', 'Garden')}</nav>
  // No WebGL, or the world chunk failing, falls back to the 2D focus screen.
  const classic = (
    <>
      {nav}
      <FocusScreen state={state} onStart={world.start} onCancel={world.giveUp} spec={spec} debug={debug}
        garden={<GardenPreview sessions={sessions} />} />
    </>
  )
  if (path === '/') {
    if (!webgl) return classic
    return (
      <GardenBoundary fallback={classic}>
        <Suspense fallback={<WorldLoading />}>
          <WorldScreen world={world} debug={debug} nav={nav} onTaskChange={(t) => { task.current = t }} />
        </Suspense>
      </GardenBoundary>
    )
  }
  return (
    <>
      {nav}
      {path === '/garden' && <GardenScreen sessions={sessions} firstRun={firstRun} onShare={() => go('/share')} />}
      {path === '/share' && <ShareScreen sessions={sessions} firstRun={firstRun} onBack={() => go('/garden')} />}
    </>
  )
}

export default function Root() {
  const [attempt, setAttempt] = useState(0)
  return <App key={attempt} onRetry={() => setAttempt((n) => n + 1)} />
}
