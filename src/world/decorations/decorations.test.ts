import { describe, expect, it } from 'vitest'
import { decorationsUnlocked, progressionFor } from '../../progression/model'
import { fixtures, FIXTURE_NOW } from '../fixtures'
import { layoutWorld } from '../layout'
import { lanternGlow } from './Decorations'
import { placeDecorations, POND_RADIUS } from './place'

const layout = layoutWorld(fixtures.sixty.map((s) => ({ id: s.id, at: s.finishedAt, kind: 'session' as const })), undefined, FIXTURE_NOW)
const all = ['path', 'fence', 'lantern', 'pond'] as const

describe('placeDecorations', () => {
  it('is deterministic and shows only unlocked kinds', () => {
    expect(placeDecorations(layout, all)).toEqual(placeDecorations(layout, all))
    expect(new Set(placeDecorations(layout, ['path']).map((d) => d.kind))).toEqual(new Set(['path']))
    expect(placeDecorations(layout, [])).toEqual([])
  })
  it('never lands on a plant tile or district interior', () => {
    for (const d of placeDecorations(layout, all)) {
      const r = d.kind === 'pond' ? POND_RADIUS : 0
      for (const { bounds: b } of layout.districts) {
        const hits = d.x + r > b.minX && d.x - r < b.maxX && d.z + r > b.minZ && d.z - r < b.maxZ
        expect(hits, `${d.id} inside ${b.minX}`).toBe(false)
      }
    }
  })
  it('places the pond once, only at 10 hours (600 min)', () => {
    const at = (m: number) => decorationsUnlocked(progressionFor([{ id: 'a', minutes: m, startedAt: FIXTURE_NOW - 6e4, finishedAt: FIXTURE_NOW, seed: 1 }], FIXTURE_NOW))
    expect(at(599)).not.toContain('pond'); expect(at(600)).toContain('pond')
    expect(placeDecorations(layout, ['pond']).length).toBe(1)
  })
  it('unlocks nothing for samples/attempts (empty earned set) and lights lanterns at night', () => {
    expect(decorationsUnlocked(progressionFor([], FIXTURE_NOW))).toEqual([])
    expect(lanternGlow(23)).toBeGreaterThan(lanternGlow(12))
  })
})
