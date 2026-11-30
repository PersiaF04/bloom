import { beforeEach, describe, expect, it, vi } from 'vitest'
import { STORAGE_KEY } from '../storage'
import { ABANDONED_KEY } from '../wave2/contracts'
import { PREFERENCES_KEY, TASK_NAMES_KEY } from '../world/contracts'
import { exportBackup, importBackup, resetGarden } from './backup'

const s = (id: string) => ({ id, minutes: 25, startedAt: 1000, finishedAt: 2000, seed: 7 })
const a = (id: string) => ({ id, plannedMinutes: 25, startedAt: 1000, abandonedAt: 1500, seed: 3 })
const good = () => ({ version: 1, exportedAt: 5, sessions: [s('s1')], attempts: [a('a1')], taskNames: { s1: 'Write' }, preferences: { sound: true, motion: 'reduced' } })
const run = (o: unknown) => importBackup(JSON.stringify(o))
const snap = () => Object.fromEntries(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)]))

beforeEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('backup', () => {
  it('round-trips and preserves unrelated keys', () => {
    localStorage.setItem('other', 'keep')
    expect(run(good()).ok).toBe(true)
    const out = exportBackup()
    expect(out.sessions).toHaveLength(1)
    expect(out.attempts).toHaveLength(1)
    expect(out.taskNames).toEqual({ s1: 'Write' })
    expect(out.preferences.sound).toBe(true)
    expect(localStorage.getItem('other')).toBe('keep')
    expect(JSON.parse(JSON.stringify(out)).sessions).toEqual(out.sessions)
  })

  it.each([
    ['bad json', '{'],
    ['wrong version', JSON.stringify({ ...good(), version: 2 })],
    ['NaN-ish date', JSON.stringify({ ...good(), exportedAt: null })],
    ['non-finite value', JSON.stringify({ ...good(), sessions: [{ ...s('x'), minutes: null }] })],
    ['finish before start', JSON.stringify({ ...good(), sessions: [{ ...s('x'), finishedAt: 1 }] })],
    ['duplicate ids', JSON.stringify({ ...good(), sessions: [s('x'), s('x')] })],
    ['bad prefs', JSON.stringify({ ...good(), preferences: { sound: 'yes' } })],
    ['oversized', ' '.repeat(5_000_001)],
  ])('rejects %s without writing', (_n, raw) => {
    localStorage.setItem(STORAGE_KEY, 'old')
    const before = snap()
    const r = importBackup(raw)
    expect(r.ok).toBe(false)
    expect(snap()).toEqual(before)
  })

  it('rolls back after a partial write failure', () => {
    localStorage.setItem(STORAGE_KEY, 'old-s')
    localStorage.setItem(PREFERENCES_KEY, 'old-p')
    localStorage.setItem('other', 'keep')
    const before = snap()
    const real = Storage.prototype.setItem
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k: string, v: string) {
      if (k === TASK_NAMES_KEY) throw Object.assign(new Error('full'), { name: 'QuotaExceededError' })
      real.call(this, k, v)
    })
    const r = run(good())
    expect(r).toMatchObject({ ok: false, error: 'quota' })
    expect(snap()).toEqual(before)
    expect(localStorage.getItem(ABANDONED_KEY)).toBeNull()
  })

  it('reports rollback failures honestly', () => {
    localStorage.setItem(STORAGE_KEY, 'old')
    const real = Storage.prototype.setItem
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k: string, v: string) {
      if (k === TASK_NAMES_KEY || (k === STORAGE_KEY && v === 'old')) throw new Error('boom')
      real.call(this, k, v)
    })
    const r = run(good())
    expect(r.ok).toBe(false)
    expect(!r.ok && r.message).toContain(STORAGE_KEY)
  })

  it('resets Bloom data only', () => {
    run(good())
    localStorage.setItem('other', 'keep')
    expect(resetGarden().ok).toBe(true)
    expect(exportBackup()).toMatchObject({ sessions: [], attempts: [], taskNames: {}, preferences: { sound: false } })
    expect(localStorage.getItem('other')).toBe('keep')
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })
})
