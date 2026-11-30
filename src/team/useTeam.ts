import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Session } from '../contracts'
import type { Member, SharedPlant } from './contracts'
import { createTeamClient, EMPTY_VIEW, startTeamPolling, TEAM_POLL_MS, TeamRequestError } from './client'
import type { Membership, TeamClient, TeamView } from './client'

export type TeamStatus = 'solo' | 'syncing' | 'live' | 'offline' | 'gone'
export interface UseTeamOptions {
  sessions: Session[]; taskFor?: (id: string) => string | undefined; client?: TeamClient; intervalMs?: number }
export interface TeamState {
  membership: Membership | null; status: TeamStatus; members: Member[]; plants: SharedPlant[]
  /** Teammate plants from the latest poll (for the "Sam grew a tree" toast); your own are left out. */
  arrived: SharedPlant[]; queued: number
  create(displayName: string): Promise<void>; join(code: string, displayName: string): Promise<void>
  leave(): void; setShareTasks(share: boolean): void
}

/** Your own island never waits on this: every failure lands in `status`, never thrown into render. */
export function useTeam({ sessions, taskFor, client: given, intervalMs = TEAM_POLL_MS }: UseTeamOptions): TeamState {
  const client = useMemo(() => given ?? createTeamClient(), [given])
  const [membership, setMembership] = useState(() => client.membership())
  const [view, setView] = useState<TeamView>(EMPTY_VIEW)
  const [arrived, setArrived] = useState<SharedPlant[]>([])
  const [status, setStatus] = useState<TeamStatus>(membership ? 'syncing' : 'solo')
  const [queued, setQueued] = useState(() => client.queued().length)
  const viewRef = useRef(view)
  const taskRef = useRef(taskFor)
  taskRef.current = taskFor

  const tick = useCallback(async () => {
    const m = client.membership()
    if (!m) return
    try {
      await client.flush()
      const { view: next, arrived: fresh } = await client.poll(viewRef.current)
      viewRef.current = next
      setView(next)
      setArrived(fresh.filter((p) => p.memberId !== m.memberId))
      setStatus('live')
    } catch (err) {
      setStatus(err instanceof TeamRequestError && err.status === 404 ? 'gone' : 'offline')
    } finally { setQueued(client.queued().length) }
  }, [client])

  useEffect(() => {
    if (!membership) return
    if (client.enqueue(sessions, taskRef.current) > 0) void tick()
  }, [client, membership, sessions, tick])

  const code = membership?.code
  useEffect(() => (code ? startTeamPolling(tick, intervalMs) : undefined), [code, intervalMs, tick])

  const enter = useCallback(async (run: () => Promise<Membership>) => {
    viewRef.current = EMPTY_VIEW
    setView(EMPTY_VIEW)
    setStatus('syncing')
    try { setMembership(await run()) } catch (err) { setStatus(membership ? 'live' : 'solo'); throw err }
  }, [membership])

  return {
    membership, status, members: view.members, plants: view.plants, arrived, queued,
    create: (name) => enter(() => client.create(name)),
    join: (code, name) => enter(() => client.join(code, name)),
    leave: () => { client.leave(); viewRef.current = EMPTY_VIEW; setView(EMPTY_VIEW); setMembership(null); setStatus('solo'); setQueued(0) },
    setShareTasks: (share) => { client.setShareTasks(share); setMembership(client.membership()) },
  }
}
