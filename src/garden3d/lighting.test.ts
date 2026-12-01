import { ACESFilmicToneMapping, NeutralToneMapping } from 'three'
import { describe, expect, it } from 'vitest'
import { DAY, RENDERER, lightFor } from './lighting'

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) // sRGB 0..1
const chroma = (hex: string) => Math.max(...rgb(hex)) - Math.min(...rgb(hex))
const HOURS = Array.from({ length: 24 }, (_, h) => h)

// Pins the bright direction-B daytime: the island went olive at dusk when r128 prototype values met three r170 physical
// light units and ACES tone mapping (prod screenshot 2026-11-30 18:01 UTC). Changing these needs a screenshot review.
describe('daytime light and colour', () => {
  it('renders with the hue-preserving neutral tone map, never ACES', () => {
    expect(RENDERER).toEqual({ toneMapping: NeutralToneMapping, toneMappingExposure: 1 })
    expect(RENDERER.toneMapping).not.toBe(ACESFilmicToneMapping)
  })
  it('pins the daytime rig', () => {
    expect(lightFor(12)).toEqual({ name: 'day', sun: '#fff6e8', sunIntensity: 2.6, sky: '#e4f3ff', ground: '#86b45a', hemiIntensity: 1.15, elevation: 0.9 })
    expect(lightFor(12)).toBe(DAY)
  })
  it.each(HOURS)('hour %i stays bright: time of day tints, never dims below 70% of day', (h) => {
    const r = lightFor(h)
    expect(r.sunIntensity).toBeGreaterThanOrEqual(DAY.sunIntensity * 0.7)
    expect(r.hemiIntensity).toBeGreaterThanOrEqual(DAY.hemiIntensity * 0.9)
    expect(r.elevation).toBeGreaterThanOrEqual(0.5) // a low sun shades the whole island
  })
  it.each(HOURS)('hour %i keeps the tint subtle and the bounce light green, not brown', (h) => {
    const r = lightFor(h), [gr, gg, gb] = rgb(r.ground)
    expect(chroma(r.sun)).toBeLessThan(0.25)
    expect(chroma(r.sky)).toBeLessThan(0.25)
    expect(gg).toBeGreaterThan(Math.max(gr, gb))
  })
})
