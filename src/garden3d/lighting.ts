export interface LightRig { name: string; sun: string; sunIntensity: number; sky: string; ground: string; hemiIntensity: number; elevation: number }

/** Time-of-day light bands (from the direction-B prototype). Hours wrap modulo 24. */
export function lightFor(hour: number): LightRig {
  const h = ((Math.floor(hour) % 24) + 24) % 24
  if (h >= 5 && h < 8) return { name: 'dawn', sun: '#ffc58a', sunIntensity: 0.9, sky: '#cfe1f2', ground: '#6b5a48', hemiIntensity: 0.55, elevation: 0.35 }
  if (h >= 8 && h < 17) return { name: 'day', sun: '#fff3dc', sunIntensity: 1.05, sky: '#d8ecff', ground: '#6e6450', hemiIntensity: 0.6, elevation: 0.9 }
  if (h >= 17 && h < 20) return { name: 'dusk', sun: '#ffa868', sunIntensity: 0.95, sky: '#f3cfb8', ground: '#5a4a52', hemiIntensity: 0.5, elevation: 0.3 }
  return { name: 'night', sun: '#b8c9ff', sunIntensity: 0.45, sky: '#5d6f9e', ground: '#1f2433', hemiIntensity: 0.5, elevation: 0.7 }
}

/** Sun position for a rig: swings east to west across the day, higher with elevation. */
export function sunPosition(hour: number): [number, number, number] {
  const a = ((hour - 6) / 12) * Math.PI
  return [Math.cos(a) * 10, 4 + lightFor(hour).elevation * 8, 6]
}
