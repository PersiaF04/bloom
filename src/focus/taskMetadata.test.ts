import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TASK_NAME_MAX, TASK_NAMES_KEY } from '../world/contracts'
import { captureTask, FALLBACK_TASK_NAME, loadTaskNames, saveTaskName, taskNameFor } from './taskMetadata'

beforeEach(() => localStorage.clear())
afterEach(() => vi.restoreAllMocks())
describe('taskMetadata', () => {
  it('survives a reload', () => {
    saveTaskName('a', 'Write essay')
    expect(loadTaskNames()).toEqual({ ok: true, value: { a: 'Write essay' } })
  })
  it('falls back for old sessions', () => {
    expect(taskNameFor('old', {})).toBe(FALLBACK_TASK_NAME)
    expect(taskNameFor('toString', {})).toBe(FALLBACK_TASK_NAME)
  })
  it('empty name removes, oversized is cut, whitespace collapses', () => {
    saveTaskName('a', 'x')
    saveTaskName('a', '   ')
    expect(loadTaskNames()).toEqual({ ok: true, value: {} })
    saveTaskName('b', 'y'.repeat(500))
    saveTaskName('c', ' a \n\t b ')
    const r = loadTaskNames()
    expect(r.ok && r.value.b.length).toBe(TASK_NAME_MAX)
    expect(r.ok && r.value.c).toBe('a b')
  })
  it('keeps unsafe markup as literal text', () => {
    saveTaskName('a', '<img src=x onerror=alert(1)>')
    expect(loadTaskNames()).toEqual({ ok: true, value: { a: '<img src=x onerror=alert(1)>' } })
  })
  it('reports corrupt data and recovers on save', () => {
    localStorage.setItem(TASK_NAMES_KEY, '{nope')
    expect(loadTaskNames()).toMatchObject({ ok: false, error: 'corrupt' })
    expect(saveTaskName('a', 'ok').ok).toBe(true)
    localStorage.setItem(TASK_NAMES_KEY, JSON.stringify({ a: 5, b: 'fine' }))
    expect(loadTaskNames()).toEqual({ ok: true, value: { b: 'fine' } })
  })
  it('reports failed storage without throwing', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    expect(saveTaskName('a', 'x')).toMatchObject({ ok: false, error: 'quota' })
    vi.restoreAllMocks()
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(loadTaskNames()).toMatchObject({ ok: false, error: 'unavailable' })
  })
  it('captureTask saves pending text and ignores empty', () => {
    expect(captureTask('a', '  Read ').ok).toBe(true)
    expect(captureTask('b', '  ').ok).toBe(true)
    expect(loadTaskNames()).toEqual({ ok: true, value: { a: 'Read' } })
  })
})
