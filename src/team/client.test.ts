import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Session } from '../contracts'
import { createMemoryStore } from './memoryStore'
import { addPlant, createTeam, joinTeam, listPlants } from './server'
import { createTeamClient, EMPTY_VIEW, startTeamPolling, TEAM_QUEUE_KEY } from './client'

const NOW = Date.UTC(2026, 10, 30, 12)
const session = (id: string, finishedAt: number, minutes = 25): Session => ({ id, minutes, startedAt: finishedAt - minutes * 6e4, finishedAt, seed: 1 })

/** fetch backed by the real handlers and an in-memory store; `down` simulates being offline. */
function fakeServer() {
  const store = createMemoryStore()
  const state = { down: false, calls: 0 }
  const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    state.calls++
    if (state.down) throw new TypeError('Failed to fetch')
    const req = new Request(new URL(String(input), 'https://bloom.test'), init)
    const path = new URL(req.url).pathname
    if (path === '/api/team') return createTeam(store, NOW)
    if (path.endsWith('/join')) return joinTeam(req, store, NOW)
    return req.method === 'GET' ? listPlants(req, store) : addPlant(req, store, NOW)
  })
  return { fetch: fetch as unknown as typeof globalThis.fetch, state, store }
}

describe('team client', () => {
  beforeEach(() => localStorage.clear())

  it('creates a team, stores membership and shares only sessions finished after joining', async () => {
    const server = fakeServer()
    const sam = createTeamClient({ fetch: server.fetch, now: () => NOW })
    const m = await sam.create('  Sam ')
    expect(m).toMatchObject({ displayName: 'Sam', shareTasks: false, sharedThrough: NOW, secret: expect.stringMatching(/^[A-Za-z0-9_-]{32,64}$/) })
    expect(createTeamClient({ fetch: server.fetch }).membership()).toEqual(m) // persisted in localStorage
    expect(sam.enqueue([session('old', NOW - 1), session('a', NOW + 1, 50)], () => 'Secret plan')).toBe(1)
    expect(sam.enqueue([session('a', NOW + 1, 50)])).toBe(0) // watermark prevents re-queueing
    expect(await sam.flush()).toBe(1)
    expect(sam.queued()).toEqual([])
    const { view, arrived } = await sam.poll(EMPTY_VIEW)
    expect(arrived).toEqual([expect.objectContaining({ sessionId: 'a', species: 'tree', minutes: 50, displayName: 'Sam' })])
    expect(JSON.stringify(view)).not.toContain('Secret')
    expect(view.members.map((x) => x.displayName)).toEqual(['Sam'])
  })

  it('attaches task names only when sharing is on', async () => {
    const server = fakeServer()
    const sam = createTeamClient({ fetch: server.fetch, now: () => NOW })
    await sam.create('Sam')
    sam.setShareTasks(true)
    sam.enqueue([session('a', NOW + 1)], () => 'Write report')
    await sam.flush()
    expect((await sam.poll(EMPTY_VIEW)).arrived[0].task).toBe('Write report')
  })

  it('keeps the queue offline and posts it in order when back online', async () => {
    const server = fakeServer()
    const sam = createTeamClient({ fetch: server.fetch, now: () => NOW })
    await sam.create('Sam')
    server.state.down = true
    sam.enqueue([session('a', NOW + 1), session('b', NOW + 2, 15)])
    expect(await sam.flush()).toBe(0)
    expect(JSON.parse(localStorage.getItem(TEAM_QUEUE_KEY)!).map((p: { sessionId: string }) => p.sessionId)).toEqual(['a', 'b'])
    server.state.down = false
    expect(await sam.flush()).toBe(2)
    expect((await sam.poll(EMPTY_VIEW)).view.plants.map((p) => p.sessionId)).toEqual(['a', 'b'])
  })

  it('stops on 5xx but drops items the server rejects for good', async () => {
    const responses = [503, 400, 201]
    const fetch = vi.fn(async () => new Response('{}', { status: responses.shift() ?? 201 }))
    localStorage.setItem('bloom:team', JSON.stringify({ code: 'abc234defg', memberId: 'm1', secret: 's'.repeat(43), displayName: 'S', joinedAt: 0, shareTasks: false, sharedThrough: 0 }))
    const c = createTeamClient({ fetch: fetch as unknown as typeof globalThis.fetch })
    c.enqueue([session('a', 1), session('b', 2)])
    expect(await c.flush()).toBe(0)
    expect(c.queued()).toHaveLength(2)
    expect(await c.flush()).toBe(1) // 'a' rejected with 400 and dropped, 'b' sent
    expect(c.queued()).toEqual([])
  })

  it('posts each item exactly once when localStorage writes fail but reads work', async () => {
    const stale = Object.create(null) as Record<string, string>
    const store = {
      getItem: (k: string) => stale[k] ?? null,
      setItem: () => { throw new Error('QuotaExceededError') },
      removeItem: () => undefined,
    } as unknown as Storage
    stale['bloom:team'] = JSON.stringify({ code: 'abc234defg', memberId: 'm1', secret: 's'.repeat(43), displayName: 'S', joinedAt: 0, shareTasks: false, sharedThrough: 0 })
    const fetch = vi.fn(async (...args: [unknown, RequestInit?]) => { void args; return new Response('{}', { status: 200 }) })
    const c = createTeamClient({ fetch: fetch as unknown as typeof globalThis.fetch, storage: store })
    c.enqueue([session('a', 1), session('b', 2)])
    expect(await c.flush()).toBe(2)
    expect(await c.flush()).toBe(0)
    expect(fetch).toHaveBeenCalledTimes(2)
    const keys = fetch.mock.calls.map(([, init]) => (init?.headers as Record<string, string>)['idempotency-key'])
    expect(keys).toEqual(['a', 'b'])
    expect(c.enqueue([session('a', 1), session('b', 2)])).toBe(0) // watermark not stale
  })

  it('merges polls by cursor without duplicates and reports only new arrivals', async () => {
    const server = fakeServer()
    const sam = createTeamClient({ fetch: server.fetch, now: () => NOW })
    await sam.create('Sam')
    sam.enqueue([session('a', NOW + 1)])
    await sam.flush()
    const first = await sam.poll(EMPTY_VIEW)
    const second = await sam.poll(first.view)
    expect(second.arrived).toEqual([])
    expect(second.view.plants).toHaveLength(1)
    expect(server.fetch).toHaveBeenLastCalledWith(expect.stringContaining('since=1'), expect.anything())
  })

  it('flushes again after an empty flush and picks up items queued mid-flush', async () => {
    const server = fakeServer()
    const sam = createTeamClient({ fetch: server.fetch, now: () => NOW })
    await sam.create('Sam')
    expect(await sam.flush()).toBe(0)
    sam.enqueue([session('a', NOW + 1)])
    const running = sam.flush()
    sam.enqueue([session('b', NOW + 2)])
    expect(await running).toBe(2)
    expect(sam.queued()).toEqual([])
  })

  it('works without localStorage', async () => {
    const server = fakeServer()
    const c = createTeamClient({ fetch: server.fetch, storage: null, now: () => NOW })
    await c.create('Sam')
    expect(c.membership()?.displayName).toBe('Sam')
    expect(localStorage.length).toBe(0)
  })
})

describe('startTeamPolling', () => {
  afterEach(() => vi.useRealTimers())
  const setVisibility = (v: DocumentVisibilityState) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: v })
    document.dispatchEvent(new Event('visibilitychange'))
  }

  it('polls every 10 s while visible, pauses when hidden and resumes on return or reconnect', async () => {
    vi.useFakeTimers()
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' })
    const tick = vi.fn()
    const stop = startTeamPolling(tick)
    await vi.advanceTimersByTimeAsync(0)
    expect(tick).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(20_000)
    expect(tick).toHaveBeenCalledTimes(3)
    setVisibility('hidden')
    await vi.advanceTimersByTimeAsync(60_000)
    expect(tick).toHaveBeenCalledTimes(3)
    setVisibility('visible')
    await vi.advanceTimersByTimeAsync(0)
    expect(tick).toHaveBeenCalledTimes(4)
    window.dispatchEvent(new Event('online'))
    await vi.advanceTimersByTimeAsync(0)
    expect(tick).toHaveBeenCalledTimes(5)
    stop()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(tick).toHaveBeenCalledTimes(5)
  })

  it('survives a failing tick', async () => {
    vi.useFakeTimers()
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' })
    const tick = vi.fn().mockRejectedValue(new Error('offline'))
    const stop = startTeamPolling(tick, 1000)
    await vi.advanceTimersByTimeAsync(2000)
    expect(tick).toHaveBeenCalledTimes(3)
    stop()
  })
})
