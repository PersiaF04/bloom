import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadAttempts, saveAttempt } from './attemptStore'
import { loadSessions, saveSession, STORAGE_KEY } from '../storage'
import { ABANDONED_KEY, type AbandonedAttempt } from '../wave2/contracts'

const a = (id: string): AbandonedAttempt => ({ id, plannedMinutes: 25, startedAt: 1, abandonedAt: 2, seed: 7 })
const err = (r: { ok: boolean; error?: string }) => (r.ok ? 'ok' : r.error)

beforeEach(() => localStorage.clear())
afterEach(() => vi.restoreAllMocks())

describe('attemptStore', () => {
  it('returns empty list when absent', () => {
    expect(loadAttempts()).toEqual({ ok: true, value: [] })
  })
  it('round-trips and appends attempts', () => {
    expect(saveAttempt(a('x')).ok).toBe(true)
    saveAttempt(a('y'))
    expect(loadAttempts()).toEqual({ ok: true, value: [a('x'), a('y')] })
  })
  it('keeps attempts out of completed sessions', () => {
    const session = { id: 's', minutes: 25, startedAt: 1, finishedAt: 2, seed: 3 }
    saveSession(session)
    const before = localStorage.getItem(STORAGE_KEY)
    saveAttempt(a('x'))
    expect(localStorage.getItem(STORAGE_KEY)).toBe(before)
    expect(loadSessions()).toEqual({ ok: true, value: [session] })
  })
  it('reports malformed JSON as corrupt and never overwrites it', () => {
    localStorage.setItem(ABANDONED_KEY, '{nope')
    expect(err(loadAttempts())).toBe('corrupt')
    expect(err(saveAttempt(a('x')))).toBe('corrupt')
    expect(localStorage.getItem(ABANDONED_KEY)).toBe('{nope')
  })
  it.each([
    ['wrong version', { version: 2, attempts: [] }],
    ['not an array', { version: 1, attempts: {} }],
    ['bad record', { version: 1, attempts: [{ id: 'x' }] }],
    ['non-finite number', { version: 1, attempts: [{ ...a('x'), seed: null }] }],
    ['null envelope', null],
  ])('treats %s as corrupt and preserves it', (_n, env) => {
    const raw = JSON.stringify(env)
    localStorage.setItem(ABANDONED_KEY, raw)
    expect(err(loadAttempts())).toBe('corrupt')
    expect(err(saveAttempt(a('z')))).toBe('corrupt')
    expect(localStorage.getItem(ABANDONED_KEY)).toBe(raw)
  })
  it('reports unavailable storage', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(err(loadAttempts())).toBe('unavailable')
    expect(err(saveAttempt(a('x')))).toBe('unavailable')
  })
  it('reports read failures as unavailable', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('boom')
    })
    expect(err(loadAttempts())).toBe('unavailable')
  })
  it('maps quota and other write errors', () => {
    const set = vi.spyOn(Storage.prototype, 'setItem')
    set.mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    expect(err(saveAttempt(a('x')))).toBe('quota')
    set.mockImplementation(() => {
      throw new Error('other')
    })
    expect(err(saveAttempt(a('x')))).toBe('unavailable')
  })
})
