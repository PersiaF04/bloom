import { useEffect, useRef, useState } from 'react'
import type { Session } from '../contracts'
import { withoutDemo } from '../garden/samples'
import { StatsBar } from '../hud/StatsBar'
import type { LevelUp } from '../world/contracts'
import { levelUps, progressionFor } from './model'

export interface HudProps { sessions: Session[]; now: number }

const TOAST_MS = 6000
/** "Tulip", "Tulip and Path", "A, B and C" — names every unlock in the toast. */
function names(up: LevelUp): string {
  const l = up.unlocked.map((u) => u.label)
  return l.length < 2 ? (l[0] ?? 'a new surprise') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`
}

/** Level chip + XP bar beside the reused stats, plus one live level-up toast. Toasts only when exactly one new
 *  earned session is appended to an unchanged history: first render, replay, import and reset never toast. */
export function Hud({ sessions, now }: HudProps) {
  const earned = withoutDemo(sessions)
  const p = progressionFor(earned, now)
  const prev = useRef<{ ids: Set<string>; p: typeof p } | null>(null)
  const [toast, setToast] = useState<LevelUp | null>(null)
  const key = earned.map((s) => s.id).join('|')

  useEffect(() => {
    const before = prev.current
    const ids = new Set(earned.map((s) => s.id))
    prev.current = { ids, p }
    if (!before) return
    const kept = [...before.ids].every((id) => ids.has(id))
    const up = kept && ids.size === before.ids.size + 1 ? levelUps(before.p, p) : null
    if (up) setToast(up)
  }, [key])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), TOAST_MS)
    return () => clearTimeout(t)
  }, [toast])

  const pct = p.xpForNext > 0 ? Math.min(100, Math.round((p.xpIntoLevel / p.xpForNext) * 100)) : 0
  return (
    <div className="relative">
      <StatsBar sessions={sessions} now={now} />
      <div className="mt-2 flex items-center gap-3 text-ink-on-ground">
        <span className="rounded-m bg-coin px-3 py-1 font-display text-on-coin shadow-[0_3px_0_var(--color-coin-press)]">
          Level {p.level}
        </span>
        <div className="flex-1">
          <div role="progressbar" aria-label="XP to next level" aria-valuemin={0} aria-valuemax={p.xpForNext}
            aria-valuenow={p.xpIntoLevel} className="h-3 overflow-hidden rounded-s bg-ground-2">
            <div className="h-full rounded-s bg-coin transition-[width] duration-500 ease-bounce" style={{ width: `${pct}%` }} />
          </div>
          <p className="text-sm">{p.xpIntoLevel} / {p.xpForNext} XP{p.next ? ` · next: ${p.next.label}` : ''}</p>
        </div>
      </div>
      <div role="status" aria-live="polite" aria-atomic="true">
        {toast && (
          <div key={`${toast.from}-${toast.to}`}
            className="absolute right-0 top-full z-10 mt-3 flex items-center gap-3 rounded-l bg-panel p-4 text-ink shadow-[0_5px_0_var(--color-coin-press)] motion-safe:animate-bounce">
            <p className="font-display text-xl">
              Level {toast.to}! <span className="font-sans text-base">Unlocked: {names(toast)}</span>
            </p>
            <button type="button" onClick={() => setToast(null)}
              className="rounded-s bg-coin px-3 py-1 font-display text-on-coin">Nice</button>
          </div>
        )}
      </div>
    </div>
  )
}
