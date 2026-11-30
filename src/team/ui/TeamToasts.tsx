import { useEffect, useRef, useState } from 'react'
import { arrivalText, detectArrivals } from '../../world/team/arrivals'
import type { TeamPlantIn } from '../../world/team/layout'

const TOAST_MS = 6000, MAX = 3

/** "Sam grew a tree, 50 min" for each teammate plant new since the last poll; the first load never toasts. */
export function TeamToasts({ plants, selfId }: { plants: TeamPlantIn[]; selfId: string | null }) {
  const seen = useRef<Set<string> | null>(null)
  const [toasts, setToasts] = useState<{ id: string; text: string }[]>([])
  useEffect(() => {
    const r = detectArrivals(seen.current, plants, selfId)
    seen.current = r.seen
    if (r.arrivals.length) setToasts((t) => [...t, ...r.arrivals.map((p) => ({ id: p.sessionId, text: arrivalText(p) }))].slice(-MAX))
  }, [plants, selfId])
  useEffect(() => {
    if (!toasts.length) return
    const t = setTimeout(() => setToasts((x) => x.slice(1)), TOAST_MS)
    return () => clearTimeout(t)
  }, [toasts])
  return (
    <ul role="status" aria-live="polite" aria-label="Team updates" className="pointer-events-none fixed right-4 bottom-24 z-20 flex flex-col items-end gap-2">
      {toasts.map((t) => (
        <li key={t.id} className="rounded-m bg-panel px-4 py-2 font-display text-lg text-ink shadow-[0_4px_0_var(--color-coin-press)] motion-safe:animate-[team-toast_400ms_var(--ease-bounce)]">
          {t.text}
        </li>
      ))}
    </ul>
  )
}
