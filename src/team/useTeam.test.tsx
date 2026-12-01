import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Session } from '../contracts'
import { createMemoryStore } from './memoryStore'
import { addPlant, createTeam, joinTeam, listPlants } from './server'
import { createTeamClient } from './client'
import { useTeam } from './useTeam'

const NOW = Date.UTC(2026, 10, 30, 12)
const store = createMemoryStore()
const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
  const req = new Request(new URL(String(input), 'https://bloom.test'), init)
  const path = new URL(req.url).pathname
  if (path === '/api/team') return createTeam(store, NOW)
  if (path.endsWith('/join')) return joinTeam(req, store, NOW)
  return req.method === 'GET' ? listPlants(req, store) : addPlant(req, store, NOW)
}) as unknown as typeof globalThis.fetch
const session = (id: string, finishedAt: number): Session => ({ id, minutes: 50, startedAt: finishedAt - 3e6, finishedAt, seed: 1 })

describe('useTeam', () => {
  beforeEach(() => localStorage.clear())

  it('stays solo until joined, then shares new sessions and shows teammates', async () => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' })
    const client = createTeamClient({ fetch, now: () => NOW })
    const { result, rerender } = renderHook((p: { sessions: Session[] }) => useTeam({ ...p, client }), { initialProps: { sessions: [] as Session[] } })
    expect(result.current.status).toBe('solo')
    await act(() => result.current.create('Sam'))
    await waitFor(() => expect(result.current.status).toBe('live'))
    expect(result.current.members.map((m) => m.displayName)).toEqual(['Sam'])

    const ana = createTeamClient({ fetch, storage: null, now: () => NOW })
    await ana.join(result.current.membership!.code, 'Ana')
    ana.enqueue([session('ana-1', NOW + 5)])
    await ana.flush()

    rerender({ sessions: [session('sam-1', NOW + 10)] })
    await waitFor(() => expect(result.current.plants.map((p) => p.sessionId)).toEqual(['ana-1', 'sam-1']))
    expect(result.current.arrived.map((p) => p.displayName)).toEqual(['Ana'])
    expect(result.current.queued).toBe(0)

    act(() => result.current.leave())
    expect(result.current).toMatchObject({ status: 'solo', membership: null, plants: [] })
  })

  it('reports a failed join without leaving solo mode', async () => {
    const client = createTeamClient({ fetch, now: () => NOW })
    const { result } = renderHook(() => useTeam({ sessions: [], client }))
    await act(() => expect(result.current.join('zzzzzzzzzz', 'Sam')).rejects.toMatchObject({ status: 404 }))
    expect(result.current.status).toBe('solo')
  })
})
