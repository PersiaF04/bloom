import { describe, expect, it } from 'vitest'
import type { Session } from '../contracts'
import { FIXTURE_NOW } from '../world/fixtures'
import { LEVEL_XP, POND_MINUTES, UNLOCKS, decorationsUnlocked, levelUps, progressionFor, xpForLevel } from './model'

const day = (n: number, minutes: number, i = 0): Session => {
  const d = new Date(FIXTURE_NOW); d.setDate(d.getDate() - n); const t = d.getTime()
  return { id: `s${n}-${i}`, minutes, startedAt: t - minutes * 6e4, finishedAt: t, seed: i }
}
const run = (m: number) => progressionFor([day(0, m)], FIXTURE_NOW)

describe('level thresholds', () => {
  it.each(LEVEL_XP.map((xp, i) => [xp, i + 1] as const))('%i XP is level %i, one less is below', (xp, level) => {
    expect(run(xp).level).toBe(level)
    if (xp > 0) expect(run(xp - 1).level).toBe(level - 1)
  })
  it('continues past the table at 200 XP per level', () => {
    expect(xpForLevel(11)).toBe(800)
    expect(run(799).level).toBe(10); expect(run(800).level).toBe(11)
  })
  it('reports progress; empty history is level 1', () => {
    expect(run(55)).toMatchObject({ level: 3, xpIntoLevel: 15, xpForNext: 40, next: { level: 4 } })
    expect(progressionFor([], FIXTURE_NOW)).toMatchObject({ level: 1, xp: 0, streak: 0, unlocked: [], next: { level: 2 } })
  })
})

describe('earned-only rewards', () => {
  it('ignores zero, negative and non-finite sessions (samples/attempts carry no minutes)', () => {
    const p = progressionFor([day(0, 25), day(1, 0), day(2, -5), day(3, NaN)], FIXTURE_NOW)
    expect(p).toMatchObject({ minutes: 25, level: 2, streak: 1 })
  })
  it('hydration/import (prev null) never level up', () => expect(levelUps(null, run(600))).toBeNull())
  it('real growth does, listing exactly the new unlocks', () => {
    const up = levelUps(run(30), run(85))
    expect(up).toMatchObject({ from: 2, to: 4 })
    expect(up?.unlocked.map((u) => u.label)).toEqual(['Stepping-stone path', 'Sunflower'])
  })
  it('no level-up within a level or on shrink', () => {
    expect(levelUps(run(20), run(30))).toBeNull(); expect(levelUps(run(100), run(10))).toBeNull()
  })
})

describe('unlock table', () => {
  it('is exact', () => {
    expect(UNLOCKS.map((u) => `${u.level}:${u.kind}:${u.label}`)).toEqual([
      '2:species:Tulip', '3:path:Stepping-stone path', '4:species:Sunflower', '5:fence:Picket fence',
      '6:species:Lavender', '7:lantern:Garden lantern', '8:species:Hydrangea', '10:pond:Pond landmark'])
  })
})

describe('decorations: streak and pond thresholds', () => {
  const streakOf = (n: number, perDay: number) => progressionFor(Array.from({ length: n }, (_, i) => day(i, perDay)), FIXTURE_NOW)
  it('path needs level 3 and a 3-day streak; fence 7 days; lantern 14', () => {
    expect(decorationsUnlocked(streakOf(2, 25))).toEqual([]); expect(decorationsUnlocked(streakOf(3, 25))).toEqual(['path'])
    expect(decorationsUnlocked(streakOf(6, 25))).toEqual(['path'])
    expect(decorationsUnlocked(streakOf(7, 25))).toEqual(['path', 'fence'])
    expect(decorationsUnlocked(streakOf(14, 25))).toEqual(['path', 'fence', 'lantern'])
  })
  it('a long streak without level never unlocks early', () => expect(decorationsUnlocked(streakOf(14, 1))).toEqual([]))
  it('pond lands at exactly 600 minutes, not 599', () => {
    expect(decorationsUnlocked(run(POND_MINUTES - 1))).not.toContain('pond')
    expect(decorationsUnlocked(run(POND_MINUTES))).toContain('pond')
  })
})
