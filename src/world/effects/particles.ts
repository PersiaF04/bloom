import { hashId } from '../../garden3d/spec'
import { easeBounce, growScale, type Vec3 } from '../../garden3d/motion'

export const BURST_MS = 900
export const BURST_COUNT = 14
const GRAVITY = 6

export interface Particle { vx: number; vy: number; vz: number }

/** Deterministic burst fan from the plant id; no randomness so tests and replays agree. */
export function makeBurst(id: string, count = BURST_COUNT): Particle[] {
  const h = hashId(id)
  return Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2 + (h % 7) * 0.1
    const speed = 0.8 + ((h >> i) % 5) * 0.15
    return { vx: Math.cos(a) * speed, vy: 2 + (i % 3) * 0.5, vz: Math.sin(a) * speed }
  })
}

export const burstAlive = (ageMs: number): boolean => ageMs >= 0 && ageMs < BURST_MS

/** Position offset after ageMs of ballistic flight; reduced motion has no particles at all. */
export function particlePos(p: Particle, ageMs: number): Vec3 {
  const t = ageMs / 1000
  return [p.vx * t, Math.max(0, p.vy * t - 0.5 * GRAVITY * t * t), p.vz * t]
}

/** Fade 1 -> 0 over the particle's life (also the reduced-motion stand-in for the burst). */
export const burstOpacity = (ageMs: number): number => (burstAlive(ageMs) ? 1 - ageMs / BURST_MS : 0)

/** Per-effect transform: bloom squashes and stretches, bounce hops, drop falls in; reduced motion only fades. */
export function effectPose(type: 'drop' | 'bloom' | 'wilt' | 'bounce', k: number, reduced: boolean): { scale: Vec3; y: number; opacity: number } {
  const c = Math.min(1, Math.max(0, k))
  if (reduced) return { scale: [1, 1, 1], y: 0, opacity: c }
  if (type === 'drop') return { scale: [1, 1, 1], y: (1 - easeBounce(c)) * 2.5, opacity: 1 }
  if (type === 'wilt') return { scale: [1, 1 - 0.3 * c, 1], y: 0, opacity: 1 }
  return { scale: growScale(c), y: type === 'bounce' ? Math.sin(c * Math.PI) * 0.25 : 0, opacity: 1 }
}

/** The halo that marks a just-planted seedling: 8 s, gently pulsing, fading out over the last 1.5 s; null when gone.
 *  Reduced motion keeps it still (no pulse) but still marks the new plant. */
export const HALO_MS = 8000
export function haloLook(ageMs: number, reduced: boolean): { scale: number; opacity: number } | null {
  if (ageMs < 0 || ageMs >= HALO_MS) return null
  const opacity = 0.85 * Math.min(1, (HALO_MS - ageMs) / 1500)
  return { scale: reduced ? 1 : 1 + 0.12 * Math.sin(ageMs / 220), opacity }
}
