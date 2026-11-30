import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadSessions, saveSession, saveSessions, STORAGE_KEY } from './storage'
import type { Session } from './contracts'

const s = (id: string): Session => ({ id, minutes: 25, startedAt: 1, finishedAt: 2, seed: 7 })
const err = (r: { ok: boolean; error?: string }) => (r.ok ? 'ok' : r.error)

beforeEach(() => localStorage.clear())
afterEach(() => vi.restoreAllMocks())

describe('storage', () => {
  it('returns empty list when absent', () => {
    expect(loadSessions()).toEqual({ ok: true, value: [] })
  })
  it('round-trips sessions', () => {
    expect(saveSessions([s('a')]).ok).toBe(true)
    expect(loadSessions()).toEqual({ ok: true, value: [s('a')] })
  })
  it('saveSession appends', () => {
    saveSession(s('a'))
    saveSession(s('b'))
    expect(loadSessions()).toEqual({ ok: true, value: [s('a'), s('b')] })
  })
  it('reports malformed JSON as corrupt and never overwrites it', () => {
    localStorage.setItem(STORAGE_KEY, '{nope')
    expect(err(loadSessions())).toBe('corrupt')
    expect(err(saveSession(s('a')))).toBe('corrupt')
    expect(localStorage.getItem(STORAGE_KEY)).toBe('{nope')
  })
  it.each([
    ['wrong version', { version: 2, sessions: [] }],
    ['not an envelope', [s('a')]],
    ['null', null],
    ['invalid record', { version: 1, sessions: [{ id: 1 }] }],
    ['wrong field type', { version: 1, sessions: [{ ...s('a'), seed: 'x' }] }],
  ])('reports %s as corrupt', (_n, data) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    expect(err(loadSessions())).toBe('corrupt')
  })
  it('reports blocked localStorage access as unavailable', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError')
    })
    expect(err(loadSessions())).toBe('unavailable')
    expect(err(saveSessions([]))).toBe('unavailable')
  })
  it('reports throwing getItem as unavailable', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('boom')
    })
    expect(err(loadSessions())).toBe('unavailable')
  })
  it('reports quota failures', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    expect(err(saveSessions([s('a')]))).toBe('quota')
  })
  it('reports other write failures as unavailable', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('boom')
    })
    expect(err(saveSessions([s('a')]))).toBe('unavailable')
  })
})
