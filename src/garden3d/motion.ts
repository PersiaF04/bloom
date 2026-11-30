/** Pure timing for plant motion. DESIGN.md ease-bounce: cubic-bezier(0.34, 1.56, 0.64, 1). */
export const GROW_MS = 1400
export type Vec3 = readonly [number, number, number]

/** Gentle sway (radians) around z; frozen at 0 under reduced motion. */
export function swayAngle(tSec: number, phase: number, reduced: boolean): number {
  return reduced ? 0 : Math.sin(tSec * 1.3 + phase) * 0.035
}

/** Progress 0..1 of a grow that began at `born`. */
export function growProgress(now: number, born: number): number {
  return Math.min(1, Math.max(0, (now - born) / GROW_MS))
}

/** Ease-out-back with a small overshoot (peaks ~1.1), exactly 1 at k=1. */
export function easeBounce(k: number): number {
  const c = Math.min(1, Math.max(0, k)) - 1
  return 1 + 2.2 * c ** 3 + 1.2 * c ** 2
}

/** Squash-and-stretch scale; bounded and exactly [1,1,1] when finished or reduced. */
export function growScale(k: number, reduced = false): Vec3 {
  if (reduced || k >= 1) return [1, 1, 1]
  const e = easeBounce(k)
  const sq = 1 + Math.sin(k * Math.PI * 2.5) * (1 - k) * 0.25
  const xz = Math.max(0.001, e / Math.sqrt(sq))
  return [xz, Math.max(0.001, e * sq), xz]
}

/** Ids to animate: only those not seen before, and none until hydrated. */
export function newlyCompleted(known: ReadonlySet<string>, ids: readonly string[], hydrated: boolean): string[] {
  return hydrated ? ids.filter((id) => !known.has(id)) : []
}
