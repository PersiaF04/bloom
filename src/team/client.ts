/** Browser side of the team island: membership in localStorage, an offline queue of finished sessions, polling. */
import type { Session } from '../contracts'
import { plant3dSpec } from '../garden3d/spec'
import { DISPLAY_NAME_MAX, MAX_MINUTES } from './contracts'
import type { Member, PlantInput, SharedPlant, TeamSnapshot } from './contracts'

export const TEAM_KEY = 'bloom:team'
export const TEAM_QUEUE_KEY = 'bloom:team-queue'
export const TEAM_POLL_MS = 10_000
const MAX_PAGES = 10
const MAX_FLUSH = 500

/** `sharedThrough`: sessions finished at or before this are already queued or were before joining. */
export interface Membership { code: string; memberId: string; secret: string; displayName: string; joinedAt: number; shareTasks: boolean; sharedThrough: number }
export interface TeamView { members: Member[]; plants: SharedPlant[]; cursor: number }
export const EMPTY_VIEW: TeamView = { members: [], plants: [], cursor: 0 }

export class TeamRequestError extends Error {
  constructor(readonly status: number, readonly code: string) { super(`team request failed: ${status} ${code}`) }
}

export interface TeamClientOptions { fetch?: typeof fetch; storage?: Storage | null; base?: string; now?: () => number }

function safeStorage(): Storage | null {
  try { return globalThis.localStorage ?? null } catch { return null }
}

export function createTeamClient(opts: TeamClientOptions = {}) {
  const doFetch = opts.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a))
  const storage = opts.storage === undefined ? safeStorage() : opts.storage
  const base = opts.base ?? '/api/team'
  const now = opts.now ?? Date.now
  const memory = new Map<string, string>() // used when localStorage is unavailable or throws
  const diverged = new Set<string>() // keys whose last persist failed: memory is the source of truth for them

  const read = <T>(key: string, fallback: T): T => {
    try {
      const raw = storage && !diverged.has(key) ? storage.getItem(key) : memory.get(key) ?? null
      return raw === null ? fallback : (JSON.parse(raw) as T)
    } catch { return fallback }
  }
  const write = (key: string, value: unknown) => {
    const raw = JSON.stringify(value)
    memory.set(key, raw)
    try {
      if (value === null) storage?.removeItem(key); else storage?.setItem(key, raw)
      diverged.delete(key)
    } catch { diverged.add(key) /* memory copy stays authoritative so a failed write can't resurrect old data */ }
  }

  async function request<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await doFetch(`${base}${path}`, { ...init, headers: { 'content-type': 'application/json', ...init?.headers } })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) throw new TeamRequestError(res.status, typeof body?.error === 'string' ? body.error : 'error')
    return body as T
  }
  const post = <T>(path: string, body: unknown, headers?: Record<string, string>) =>
    request<T>(path, { method: 'POST', body: JSON.stringify(body), headers })

  const membership = () => read<Membership | null>(TEAM_KEY, null)
  const queued = () => read<PlantInput[]>(TEAM_QUEUE_KEY, [])

  async function join(code: string, displayName: string): Promise<Membership> {
    const clean = code.trim().toLowerCase()
    const name = displayName.trim().slice(0, DISPLAY_NAME_MAX)
    const { memberId, secret } = await post<{ memberId: string; secret: string }>(`/${encodeURIComponent(clean)}/join`, { displayName: name })
    const at = now()
    const next: Membership = { code: clean, memberId, secret, displayName: name, joinedAt: at, shareTasks: false, sharedThrough: at }
    write(TEAM_KEY, next)
    write(TEAM_QUEUE_KEY, [])
    return next
  }

  /** Queues finished sessions newer than the watermark. Task text is attached only if the member shares it. */
  function enqueue(sessions: Session[], taskFor: (id: string) => string | undefined = () => undefined): number {
    const m = membership()
    if (!m) return 0
    const fresh = sessions.filter((s) => s.finishedAt > m.sharedThrough).sort((a, b) => a.finishedAt - b.finishedAt)
    if (fresh.length === 0) return 0
    const items = fresh.map((s): PlantInput => {
      const { species, spec } = plant3dSpec(s)
      const item: PlantInput = {
        memberId: m.memberId, secret: m.secret, sessionId: s.id, species, at: s.finishedAt,
        minutes: Math.min(MAX_MINUTES, Math.max(1, Math.round(s.minutes))), hue: ((Math.round(spec.hue) % 360) + 360) % 360 }
      const task = m.shareTasks ? taskFor(s.id) : undefined
      return task ? { ...item, shareTask: true, task } : item
    })
    write(TEAM_QUEUE_KEY, [...queued(), ...items])
    write(TEAM_KEY, { ...m, sharedThrough: fresh[fresh.length - 1].finishedAt })
    return items.length
  }

  let flushing: Promise<number> | null = null
  /** Posts the queue in order. Network errors, 429 and 5xx stop and keep the rest; other 4xx drop the item. */
  function flush(): Promise<number> {
    flushing ??= (async () => {
      const m = membership()
      let sent = 0
      // Re-reads the head each time, so sessions queued while a flush is running go out in the same flush.
      // Hard cap per flush as a backstop against any request loop.
      for (let item = queued()[0], n = 0; item && n < MAX_FLUSH; item = queued()[0], n++) {
        if (m && item.memberId === m.memberId) {
          try { await post(`/${m.code}/plants`, item, { 'idempotency-key': item.sessionId }); sent++ } catch (err) {
            if (!(err instanceof TeamRequestError) || err.status === 429 || err.status >= 500) break
          }
        }
        write(TEAM_QUEUE_KEY, queued().slice(1))
      }
      return sent
    })().finally(() => { flushing = null }) // async, so it runs after the assignment even for an empty queue
    return flushing
  }

  /** Fetches everything after view.cursor (following `more`); `arrived` lists only the new plants. */
  async function poll(view: TeamView): Promise<{ view: TeamView; arrived: SharedPlant[] }> {
    const m = membership()
    if (!m) return { view: EMPTY_VIEW, arrived: [] }
    let { cursor, members } = view
    const arrived: SharedPlant[] = []
    for (let page = 0; page < MAX_PAGES; page++) {
      const snap = await request<TeamSnapshot>(`/${m.code}/plants?since=${cursor}`)
      members = snap.members
      arrived.push(...snap.plants)
      cursor = snap.cursor
      if (!snap.more) break
    }
    const seen = new Set(view.plants.map((p) => `${p.memberId}/${p.sessionId}`))
    const fresh = arrived.filter((p) => !seen.has(`${p.memberId}/${p.sessionId}`))
    return { view: { members, plants: [...view.plants, ...fresh], cursor }, arrived: fresh }
  }

  return {
    membership, queued, join, enqueue, flush, poll,
    create: async (displayName: string) => join((await post<{ code: string }>('', {})).code, displayName),
    setShareTasks: (shareTasks: boolean) => {
      const m = membership()
      if (!m) return
      write(TEAM_KEY, { ...m, shareTasks })
      if (!shareTasks) write(TEAM_QUEUE_KEY, queued().map((q) => { const c = { ...q }; delete c.task; delete c.shareTask; return c }))
    },
    leave: () => { write(TEAM_KEY, null); write(TEAM_QUEUE_KEY, []) },
  }
}
export type TeamClient = ReturnType<typeof createTeamClient>

/** Runs `tick` now and every intervalMs while the document is visible, and again when the browser comes online. */
export function startTeamPolling(tick: () => unknown, intervalMs = TEAM_POLL_MS, doc: Document = document, win: Window = window): () => void {
  let timer: ReturnType<typeof setInterval> | null = null
  const run = () => { void Promise.resolve().then(tick).catch(() => undefined) }
  const sync = () => {
    if (timer !== null) { clearInterval(timer); timer = null }
    if (doc.visibilityState !== 'visible') return
    run()
    timer = setInterval(run, intervalMs)
  }
  const onOnline = () => { if (doc.visibilityState === 'visible') run() }
  doc.addEventListener('visibilitychange', sync)
  win.addEventListener('online', onOnline)
  sync()
  return () => {
    if (timer !== null) clearInterval(timer)
    doc.removeEventListener('visibilitychange', sync)
    win.removeEventListener('online', onOnline)
  }
}
