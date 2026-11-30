import { NeutralToneMapping } from 'three'

export interface LightRig { name: string; sun: string; sunIntensity: number; sky: string; ground: string; hemiIntensity: number; elevation: number }

/** Renderer colour pipeline. R3F's default ACES filmic curve pulls mid greens to olive; Khronos PBR Neutral keeps hue
 *  and saturation, so the island stays the bright game green of direction B. Output stays sRGB (R3F default). */
export const RENDERER = { toneMapping: NeutralToneMapping, toneMappingExposure: 1 } as const

/** Bright, saturated daytime. Intensities are three r155+ physical units: the r128 prototype's legacy 1.05 / 0.6 read
 *  roughly pi times brighter there, which is why the ported values looked dim here. The ground colour is a grass bounce,
 *  never brown, so the hemisphere never muddies the tiles. */
export const DAY: LightRig = { name: 'day', sun: '#fff6e8', sunIntensity: 2.6, sky: '#e4f3ff', ground: '#86b45a', hemiIntensity: 1.15, elevation: 0.9 }

/** Time of day is a subtle tint on the day rig, never a dimmer: the island stays bright and green at every hour. */
const MOODS: Record<'dawn' | 'dusk' | 'night', Partial<LightRig>> = {
  dawn: { sun: '#fff0dc', sunIntensity: 2.4, sky: '#e8f1f8', elevation: 0.75 },
  dusk: { sun: '#ffeedd', sunIntensity: 2.4, sky: '#f2eeea', elevation: 0.75 },
  night: { sun: '#e2e8ff', sunIntensity: 1.9, sky: '#d2dcf4', ground: '#7fa874', hemiIntensity: 1.05, elevation: 0.8 },
}

/** Time-of-day light bands. Hours wrap modulo 24. */
export function lightFor(hour: number): LightRig {
  const h = ((Math.floor(hour) % 24) + 24) % 24
  const name = h >= 5 && h < 8 ? 'dawn' : h >= 8 && h < 17 ? 'day' : h >= 17 && h < 20 ? 'dusk' : 'night'
  return name === 'day' ? DAY : { ...DAY, ...MOODS[name], name }
}

/** Sun position for a rig: swings east to west across the day, higher with elevation. */
export function sunPosition(hour: number): [number, number, number] {
  const a = ((hour - 6) / 12) * Math.PI
  return [Math.cos(a) * 10, 4 + lightFor(hour).elevation * 8, 6]
}
