import { createElement } from 'react'
import { expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { STORAGE_KEY } from '../storage'
import { MODE_KEY } from '../garden3d/policy'
import { ABANDONED_KEY } from '../wave2/contracts'
import { DEFAULT_PREFERENCES, PREFERENCES_KEY, TASK_NAMES_KEY, TOUR_KEY } from './contracts'
import { useWorld } from './context'
import { FIXTURE_NOW, fixtures, worldAttempts, worldSessions, worldTaskNames } from './fixtures'

const weeks = (ts: number[]) => new Set(ts.map((t) => { const d = new Date(t); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toDateString() })).size

it('gives 0/60/500 deterministic, unique, chronological past sessions across weeks', () => {
  expect([fixtures.empty, fixtures.sixty, fixtures.large].map((s) => s.length)).toEqual([0, 60, 500])
  expect(worldSessions(60)).toEqual(fixtures.sixty)
  for (const list of [fixtures.sixty, fixtures.large]) {
    expect(new Set(list.map((s) => s.id)).size).toBe(list.length)
    expect(list.every((s, i) => s.finishedAt < FIXTURE_NOW && (i === 0 || s.startedAt > list[i - 1].startedAt))).toBe(true)
  }
  expect(weeks(fixtures.sixty.map((s) => s.startedAt))).toBeGreaterThanOrEqual(3)
  expect(weeks(fixtures.large.map((s) => s.startedAt))).toBeGreaterThanOrEqual(20)
})
it('keeps attempts, names, preferences and tour under distinct keys with quiet defaults', () => {
  expect(Object.keys(worldTaskNames(fixtures.sixty))).toEqual(fixtures.sixty.map((s) => s.id))
  expect(worldAttempts(60)).toHaveLength(6)
  const keys = [STORAGE_KEY, ABANDONED_KEY, MODE_KEY, TASK_NAMES_KEY, PREFERENCES_KEY, TOUR_KEY]
  expect(new Set(keys).size).toBe(keys.length)
  expect(DEFAULT_PREFERENCES).toEqual({ sound: false, motion: 'system' })
})
it('useWorld fails loudly outside the provider', () => {
  expect(() => render(createElement(() => { useWorld(); return null }))).toThrow(/WorldProvider/)
})
