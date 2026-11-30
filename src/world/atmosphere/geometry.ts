import type { Bounds } from '../contracts'

export const MAX_CLOUDS = 6
export const MAX_GRASS = 400
export const WATER_SEGMENTS = 24
export const SHADOW_MAP = 2048
export const WATER_MARGIN = 30

/** Small deterministic PRNG (mulberry32) so geometry never differs between renders. */
export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface Cloud { x: number; y: number; z: number; scale: number; speed: number }
export interface Blade { x: number; z: number; rotation: number; scale: number; phase: number }

export function cloudLayout(bounds: Bounds, count = MAX_CLOUDS, seed = 7): Cloud[] {
  const r = rng(seed), span = Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ) + WATER_MARGIN
  return Array.from({ length: Math.min(count, MAX_CLOUDS) }, () => ({
    x: (r() - 0.5) * span, y: 9 + r() * 3, z: (r() - 0.5) * span, scale: 1.4 + r() * 1.6, speed: 0.15 + r() * 0.25 }))
}

/** Grass tufts on the rim of the plot, just outside its bounds; capped at MAX_GRASS. */
export function grassLayout(bounds: Bounds, count = 160, seed = 11): Blade[] {
  const r = rng(seed), n = Math.min(count, MAX_GRASS)
  const w = bounds.maxX - bounds.minX, d = bounds.maxZ - bounds.minZ
  return Array.from({ length: n }, () => ({
    x: bounds.minX + r() * w, z: bounds.minZ + r() * d, rotation: r() * Math.PI * 2, scale: 0.6 + r() * 0.6, phase: r() * Math.PI * 2 }))
}

/** Wave height at a point; a frozen time (reduced motion) gives a still surface. */
export const waveY = (x: number, z: number, t: number) => Math.sin(x * 0.6 + t) * 0.04 + Math.cos(z * 0.5 + t * 0.8) * 0.03

/** Cloud x after drifting for t seconds, wrapped inside the span. */
export function drift(c: Cloud, t: number, span: number) {
  const half = span / 2
  return ((c.x + c.speed * t + half) % span + span) % span - half
}

/** Grass sway angle; 0 when motion is frozen. */
export const sway = (b: Blade, t: number) => Math.sin(t * 1.4 + b.phase) * 0.12
