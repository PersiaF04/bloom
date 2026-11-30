import { useCallback, useEffect, useMemo, useState } from 'react'
import '../styles.css'
import { FocusScreen } from '../focus/FocusScreen'
import { useFocus } from '../focus/useFocus'
import { GardenPreview, GardenScreen } from '../garden/GardenScreen'
import { generatePlantSpec } from '../plants/generate'
import { ShareScreen } from '../share/ShareScreen'
import { ErrorScreen } from './ErrorScreen'

const PATHS = ['/', '/garden', '/share']
// Vite's base (e.g. /bloom/ on the harmony preview): routes are matched without it and links keep it.
const BASE = import.meta.env.BASE_URL.replace(/\/$/, '')
const stripBase = (p: string) => (BASE && p.startsWith(BASE) ? p.slice(BASE.length) || '/' : p)
const here = () => ({ path: stripBase(window.location.pathname), search: window.location.search })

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
  const focus = useFocus({ debug })
  const spec = useMemo(
    () => generatePlantSpec(focus.state.startedAt ?? 0, focus.state.minutes || 25, 12),
    [focus.state.startedAt, focus.state.minutes],
  )
  // sessions only ever holds earned data; demo plants are added inside the screens on first run.
  const firstRun = focus.sessions.length === 0

  if (focus.error && focus.phase.status !== 'running') {
    return <ErrorScreen kind="storage" detail={focus.error.message} onRetry={onRetry} />
  }
  const path = loc.path.length > 1 ? loc.path.replace(/\/$/, '') : loc.path
  if (!PATHS.includes(path)) return <ErrorScreen kind="notfound" onHome={() => go('/')} />
  const link = (to: string, label: string) => (
    <a href={to} onClick={(e) => { e.preventDefault(); go(to) }}>{label}</a>
  )
  return (
    <>
      <nav aria-label="Main" className="flex gap-4 p-4">{link('/', 'Timer')}{link('/garden', 'Garden')}</nav>
      {path === '/' && (
        <FocusScreen state={focus.state} onStart={focus.start} onCancel={focus.cancel} spec={spec} debug={debug}
          garden={<GardenPreview sessions={focus.sessions} />} />
      )}
      {path === '/garden' && <GardenScreen sessions={focus.sessions} firstRun={firstRun} onShare={() => go('/share')} />}
      {path === '/share' && <ShareScreen sessions={focus.sessions} firstRun={firstRun} onBack={() => go('/garden')} />}
    </>
  )
}

export default function Root() {
  const [attempt, setAttempt] = useState(0)
  return <App key={attempt} onRetry={() => setAttempt((n) => n + 1)} />
}
