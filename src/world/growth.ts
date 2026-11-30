import type { Session } from '../contracts'
import type { AbandonedAttempt } from '../wave2/contracts'
import { hashId } from '../garden3d/spec'
import type { Growth, GrowthStage } from './contracts'

const DAY = 864e5
export const WILTED_SCALE = 0.45

const clamp01 = (n: number): number => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0)
const ease = (p: number): number => 1 - (1 - p) ** 2 // fast early growth, settles at full size

/** Stable per-id size variation of 0.94..1.06, derived from hashId so replays and devices agree. */
export function sizeJitter(id: string): number {
  return 0.94 + (hashId(id) % 13) / 100
}

/** Time until a finished plant is fully mature: longer sessions take longer (15m ≈ 1.6d, 25m = 2d, 50m = 3d). */
export function matureAfterMs(minutes: number): number {
  return (1 + Math.max(0, minutes) / 25) * DAY
}

/** Age thresholds as a share of matureAfter: seedling < 1/3 <= young < 1 <= mature. */
export function stageAt(progress: number): Exclude<GrowthStage, 'wilted'> {
  return progress >= 1 ? 'mature' : progress >= 1 / 3 ? 'young' : 'seedling'
}

/** A finished session as it looks at `now` (explicit clock, so replay and local-day progression are pure). */
export function sessionGrowth(s: Session, now: number): Growth {
  const progress = clamp01((now - s.finishedAt) / matureAfterMs(s.minutes))
  return { stage: stageAt(progress), progress, scale: (0.35 + 0.65 * ease(progress)) * sizeJitter(s.id) }
}

/** Sessions already finished at `now`; later ones are future and never planted. */
export function pastSessions(sessions: Session[], now: number): Session[] {
  return sessions.filter((s) => s.finishedAt <= now)
}

/** An abandoned attempt is a wilted stem in place with a small stable size variation; it never matures. */
export function attemptGrowth(a: AbandonedAttempt, now: number): Growth | null {
  if (a.abandonedAt > now) return null
  return { stage: 'wilted', progress: 0, scale: WILTED_SCALE * sizeJitter(a.id) }
}

export function pastAttempts(attempts: AbandonedAttempt[], now: number): AbandonedAttempt[] {
  return attempts.filter((a) => a.abandonedAt <= now)
}

/** Live progress = elapsed / timer phase duration, never minutes, so a 1-minute debug session passes every stage. */
export function liveProgress(elapsedMs: number, durationMs: number): number {
  return durationMs > 0 ? clamp01(elapsedMs / durationMs) : 0
}

export function liveGrowth(progress: number): Growth {
  const p = clamp01(progress)
  const stage: GrowthStage = p < 0.1 ? 'seed' : p < 0.45 ? 'seedling' : p < 1 ? 'young' : 'mature'
  return { stage, progress: p, scale: 0.15 + 0.85 * ease(p) }
}
