import type { TeamPlantIn } from '../../world/team/layout'

/** A member's focus minutes since local midnight of `now`. */
export function todayMinutes(plants: readonly TeamPlantIn[], memberId: string, now: number): number {
  const start = new Date(now); start.setHours(0, 0, 0, 0)
  return plants.reduce((n, p) => (p.memberId === memberId && p.at >= start.getTime() && p.at <= now ? n + p.minutes : n), 0)
}
/** Shareable invite link; opening it pre-fills the join form. */
export const inviteLink = (code: string, origin = globalThis.location?.origin ?? ''): string => `${origin}/?team=${encodeURIComponent(code)}`
