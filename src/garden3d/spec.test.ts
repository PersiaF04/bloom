import { describe, expect, it } from 'vitest'
import type { Session } from '../contracts'
import { hashId, hourOfDay, plant3dSpec, speciesFor } from './spec'

const at = (iso: string) => Date.parse(iso)
const mk = (id: string, minutes: number, iso = '2026-03-01T09:00:00Z'): Session =>
  ({ id, minutes, startedAt: at(iso), finishedAt: at(iso) + minutes * 60000, seed: 1 })

describe('plant3dSpec', () => {
  it('maps duration boundaries to species', () => {
    const got = [1, 15, 24, 25, 49, 50, 90].map(speciesFor)
    expect(got).toEqual(['flower', 'flower', 'flower', 'bush', 'bush', 'tree', 'tree'])
  })
  it('is identical for a repeated id and ignores the stored seed', () => {
    const a = plant3dSpec(mk('abc', 25))
    expect(plant3dSpec({ ...mk('abc', 25), seed: 999 })).toEqual(a)
    expect(a.spec.seed).toBe(hashId('abc'))
    expect(hashId('abc')).not.toBe(hashId('abd'))
  })
  it('grows taller with duration for the same id', () => {
    expect(plant3dSpec(mk('x', 50)).spec.height).toBeGreaterThan(plant3dSpec(mk('x', 15)).spec.height)
  })
  it('reads the hour in UTC and shifts colour across time bands', () => {
    expect(hourOfDay(at('2026-03-01T23:30:00-05:00'))).toBe(4)
    const hues = [3, 9, 15, 21].map((h) => plant3dSpec(mk('same', 25, `2026-03-01T${String(h).padStart(2, '0')}:00:00Z`)))
    expect(hues.map((p) => p.hourOfDay)).toEqual([3, 9, 15, 21])
    expect(new Set(hues.map((p) => p.spec.hue)).size).toBeGreaterThan(1)
  })
})
