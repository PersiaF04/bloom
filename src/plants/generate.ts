import type { PlantSpec } from '../contracts'

/** Accessible hue bands (degrees) matching the custom color tokens; species picks one band. */
export const HUE_BANDS: readonly (readonly [number, number])[] = [
  [330, 350], // rose
  [20, 40], // apricot
  [45, 60], // marigold
  [140, 160], // sage
  [200, 220], // sky
  [265, 285], // lavender
]
/** Petal count per species (leaf/flower shape). */
export const SPECIES_PETALS: readonly number[] = [5, 6, 8, 5, 12, 7]

/** mulberry32: small deterministic PRNG, stable across reloads. */
export function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Hour of day (0-23) from epoch ms in local time. */
export function hourOf(at: number): number {
  return new Date(at).getHours()
}

/** Deterministic spec from session seed, duration (minutes) and start hour (0-23). */
export function generatePlantSpec(seed: number, minutes: number, hour: number): PlantSpec {
  const r = rng(seed)
  const m = Math.max(1, Math.min(180, Math.round(minutes)))
  const h = ((Math.floor(hour) % 24) + 24) % 24
  const species = Math.floor(r() * HUE_BANDS.length)
  const [lo, hi] = HUE_BANDS[species]
  // Time of day shifts hue within the band: morning low end, evening high end.
  const warmth = 0.5 + 0.5 * Math.sin(((h - 6) / 24) * 2 * Math.PI)
  const hue = Math.round(lo + (hi - lo) * Math.min(1, Math.max(0, 0.5 * r() + 0.5 * warmth)))
  const stems = Math.min(7, 1 + Math.floor(r() * 2) + Math.floor(m / 30))
  const height = Math.round((40 + Math.min(m, 60) + r() * 10) * 10) / 10
  return { seed, minutes: m, stems, hue, petals: SPECIES_PETALS[species], height }
}
