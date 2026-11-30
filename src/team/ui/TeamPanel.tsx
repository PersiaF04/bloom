import { useState, type FormEvent } from 'react'
import { Button } from '../../ui/Button'
import type { TeamMemberIn, TeamPlantIn } from '../../world/team/layout'
import { MemberList } from './MemberList'
import { inviteLink } from './today'
import './team.css'

export interface TeamPanelProps {
  code: string | null; selfId: string | null; members: TeamMemberIn[]; plants: TeamPlantIn[]; now: number
  busy?: boolean; error?: string | null; initialCode?: string
  onCreate(name: string): void; onJoin(code: string, name: string): void; onLeave(): void
}

function Field({ label, value, onChange, max = 24, hint }: { label: string; value: string; onChange: (v: string) => void; max?: number; hint?: string }) {
  return (
    <div className="team-field">
      <label className="team-field">{label}
        <input type="text" maxLength={max} value={value} aria-invalid={!!hint || undefined} aria-describedby={hint ? 'team-hint' : undefined} onChange={(e) => onChange(e.target.value)} />
      </label>
      {hint && <span id="team-hint" className="text-sm font-normal">{hint}</span>}
    </div>
  )
}

/** Create or join a team island, then share the invite, see who's focusing today and leave. */
export function TeamPanel(p: TeamPanelProps) {
  const [name, setName] = useState(''), [code, setCode] = useState(p.initialCode ?? ''), [copied, setCopied] = useState(false), [sure, setSure] = useState(false), [missing, setMissing] = useState(false)
  const submit = (fn: () => void) => (e: FormEvent) => { e.preventDefault(); setMissing(!name.trim()); if (name.trim()) fn() }
  const copy = async () => { try { await navigator.clipboard.writeText(inviteLink(p.code!)); setCopied(true) } catch { setCopied(false) } }
  return (
    <section aria-labelledby="team-title" className="panel flex flex-col gap-4">
      <h2 id="team-title" className="text-2xl">Team island</h2>
      {p.error && <p role="alert" className="rounded-s border-2 border-on-coin bg-coin px-3 py-2 text-on-coin">{p.error}</p>}
      {!p.code ? <>
        <p>Grow one island together. Everyone's finished sessions land in their own corner. Task names stay private.</p>
        <Field label="Your name" value={name} onChange={setName} hint={missing ? "Add your name so your team knows whose corner is whose." : undefined} />
        <form onSubmit={submit(() => p.onCreate(name.trim()))}><Button type="submit" disabled={p.busy} className="w-full">Create a team island</Button></form>
        <form onSubmit={submit(() => p.onJoin(code.trim(), name.trim()))} className="flex flex-col gap-2 border-t-2 border-rule pt-4">
          <Field label="Invite code" value={code} onChange={setCode} max={16} />
          <Button type="submit" variant="quiet" disabled={p.busy || !code.trim()}>Join</Button>
        </form>
      </> : <>
        <div className="flex flex-wrap items-center gap-3">
          <p>Invite code <span className="font-display text-2xl tracking-wider">{p.code}</span></p>
          <Button variant="quiet" onClick={copy}>Copy invite link</Button>
          <span role="status" className="text-sm">{copied ? 'Link copied' : ''}</span>
        </div>
        {p.members.length ? <MemberList members={p.members} plants={p.plants} selfId={p.selfId} now={p.now} />
          : <p>No one here yet. Share the link to invite your team.</p>}
        <Button variant="quiet" disabled={p.busy} onClick={() => (sure ? (setSure(false), p.onLeave()) : setSure(true))}>
          {sure ? 'Yes, leave this team' : 'Leave team'}
        </Button>
        {sure && <p className="text-sm">Your own island stays as it is.</p>}
      </>}
    </section>
  )
}
