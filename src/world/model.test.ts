import { describe, expect, it } from 'vitest'
import { FIXTURE_NOW, worldAttempts, worldSessions, worldTaskNames } from './fixtures'
import { buildWorld, type LiveInput } from './model'

const base = { attempts: [], names: {}, active: null, now: FIXTURE_NOW, sample: false }
const live = (id: string, elapsedMs: number): LiveInput => ({ id, status: 'running', startedAt: FIXTURE_NOW - elapsedMs, durationMs: 6e4, elapsedMs, seed: 5 })

describe('buildWorld', () => {
  it('keeps the live tile through completion without a duplicate or jump', () => {
    const a = buildWorld({ ...base, sessions: worldSessions(5), active: live('new', 3e4) })
    expect(a.active?.progress).toBe(0.5)
    const liveSlot = a.plants.find((p) => p.kind === 'live')!.slot
    const done = { id: 'new', minutes: 1, startedAt: FIXTURE_NOW - 6e4, finishedAt: FIXTURE_NOW - 1, seed: 5 }
    const b = buildWorld({ ...base, sessions: [...worldSessions(5), done], active: live('new', 6e4), prev: a.layout })
    expect(b.plants.filter((p) => p.id === 'new')).toHaveLength(1)
    expect(b.plants.find((p) => p.id === 'new')).toMatchObject({ kind: 'session', slot: { x: liveSlot.x, z: liveSlot.z } })
    expect(b.active).toBeNull()
  })
  it('keeps an abandoned plant wilted on its tile', () => {
    const w = buildWorld({ ...base, sessions: worldSessions(10), attempts: worldAttempts(10), names: worldTaskNames(worldSessions(10)) })
    const wilted = w.plants.filter((p) => p.kind === 'attempt')
    expect(wilted).toHaveLength(1)
    expect(wilted[0].growth.stage).toBe('wilted')
    expect(w.progression.minutes).toBe(worldSessions(10).reduce((s, x) => s + x.minutes, 0))
  })
  it('never earns from samples and labels them', () => {
    const w = buildWorld({ ...base, sessions: worldSessions(20), sample: true })
    expect(w.plants.every((p) => p.kind === 'sample')).toBe(true)
    expect(w.progression).toMatchObject({ minutes: 0, level: 1 })
    expect(w.summary).toMatch(/^Sample garden: 20 plants/)
  })
  it('replays from empty to full with stable slots', () => {
    const sessions = worldSessions(60), first = Math.min(...sessions.map((s) => s.finishedAt))
    const full = buildWorld({ ...base, sessions })
    expect(buildWorld({ ...base, sessions, replay: first - 1 }).plants).toHaveLength(0)
    const mid = buildWorld({ ...base, sessions, replay: sessions[30].finishedAt })
    expect(mid.plants.length).toBe(31)
    for (const p of mid.plants) expect(full.plants.find((q) => q.id === p.id)!.slot).toEqual(p.slot)
    expect(buildWorld({ ...base, sessions, replay: FIXTURE_NOW }).plants).toHaveLength(60)
    expect(mid.active).toBeNull()
  })
  it('composes 500 sessions with unique tiles and a matching summary', () => {
    const w = buildWorld({ ...base, sessions: worldSessions(500) })
    expect(w.plants).toHaveLength(500)
    expect(new Set(w.plants.map((p) => `${p.slot.x},${p.slot.z}`)).size).toBe(500)
    expect(w.summary).toContain('500 plants')
    expect(w.districts.length).toBeGreaterThan(10)
  })
})
