import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Button } from '../../ui/Button'
import { TeamRequestError } from '../client'
import type { TeamState, TeamStatus } from '../useTeam'
import { TeamPanel } from './TeamPanel'

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), a[href]'

/** The invite link is `/?team=<code>`; the dialog opens with that code filled in. */
export function inviteCodeFromUrl(search = globalThis.location?.search ?? ''): string | undefined {
  return new URLSearchParams(search).get('team')?.trim() || undefined
}

export function failureText(err: unknown): string {
  if (err instanceof TeamRequestError && err.status === 404) return 'No team island has that invite code. Check it and try again.'
  if (err instanceof TeamRequestError && err.status === 429) return 'Too many tries in a row. Wait a minute, then try again.'
  return "Couldn't reach the team island. Your own garden is safe; try again in a moment."
}

const STATUS_TEXT: Partial<Record<TeamStatus, string>> = {
  offline: "Offline. Your finished sessions wait here and join the team island when you're back.",
  gone: 'This team island no longer exists. Leave it to create or join another.',
}

/** The team island panel as a modal dialog: focus moves in, Tab stays in, Escape closes, focus returns. */
export function TeamDialog({ open, onClose, team, now }: { open: boolean; onClose: () => void; team: TeamState; now: number }) {
  const box = useRef<HTMLDivElement>(null)
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (!open) return
    const before = document.activeElement as HTMLElement | null
    box.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus()
    return () => { setError(null); before?.focus?.() }
  }, [open])
  if (!open) return null
  const run = (action: () => Promise<void>) => {
    setBusy(true); setError(null)
    action().catch((err: unknown) => setError(failureText(err))).finally(() => setBusy(false))
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); onClose(); return }
    if (e.key !== 'Tab') return
    const items = [...(box.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])]
    const first = items[0], last = items[items.length - 1]
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus() }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus() }
  }
  const m = team.membership
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/50 p-4" onClick={onClose}>
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby="team-title" data-testid="team-dialog"
        className="w-full max-w-md" onKeyDown={onKey} onClick={(e) => e.stopPropagation()}>
        <TeamPanel code={m?.code ?? null} selfId={m?.memberId ?? null} members={team.members} plants={team.plants} now={now}
          busy={busy} error={error ?? STATUS_TEXT[team.status] ?? null} initialCode={inviteCodeFromUrl()}
          onCreate={(name) => run(() => team.create(name))} onJoin={(code, name) => run(() => team.join(code, name))}
          onLeave={() => { team.leave(); onClose() }} />
        <Button variant="quiet" className="mt-3 w-full" onClick={onClose}>Close</Button>
      </div>
    </div>
  )
}
