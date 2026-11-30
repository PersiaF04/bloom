import { describe, expect, it } from 'vitest'
import { HUE_BANDS, SPECIES_PETALS, generatePlantSpec } from './generate'

describe('generatePlantSpec', () => {
  it('is repeatable (fixtures)', () => {
    expect(generatePlantSpec(42, 25, 9)).toEqual(generatePlantSpec(42, 25, 9))
    expect(JSON.stringify(generatePlantSpec(1, 25, 9))).toBe(JSON.stringify(generatePlantSpec(1, 25, 9)))
  })
  it('varies species across seeds', () => {
    const specs = Array.from({ length: 200 }, (_, i) => generatePlantSpec(i * 7919 + 1, 25, 12))
    expect(new Set(specs.map((s) => s.petals)).size).toBeGreaterThan(3)
    expect(new Set(specs.map((s) => s.hue)).size).toBeGreaterThan(10)
  })
  it('keeps values in valid ranges and token bands', () => {
    for (let i = 0; i < 300; i++) {
      const s = generatePlantSpec(i * 104729, (i % 200) - 5, i % 30)
      expect(s.minutes).toBeGreaterThanOrEqual(1)
      expect(s.minutes).toBeLessThanOrEqual(180)
      expect(s.stems).toBeGreaterThanOrEqual(1)
      expect(s.stems).toBeLessThanOrEqual(7)
      expect(SPECIES_PETALS).toContain(s.petals)
      expect(HUE_BANDS.some(([lo, hi]) => s.hue >= lo && s.hue <= hi)).toBe(true)
      expect(s.height).toBeGreaterThan(0)
    }
  })
  it('is sensitive to duration', () => {
    const a = generatePlantSpec(5, 5, 12)
    const b = generatePlantSpec(5, 90, 12)
    expect(b.height).toBeGreaterThan(a.height)
    expect(b.stems).toBeGreaterThan(a.stems)
  })
  it('is sensitive to time of day', () => {
    const hues = new Set(Array.from({ length: 24 }, (_, h) => generatePlantSpec(5, 25, h).hue))
    expect(hues.size).toBeGreaterThan(1)
  })
})
