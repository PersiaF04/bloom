import type { Session } from '../contracts'

const T0 = Date.UTC(2026, 0, 5, 9)

/** Deterministic sessions: fixed times and seeds. */
export const sessions: Session[] = [25, 50, 15].map((m, i) => ({
  id: `s${i + 1}`, minutes: m, startedAt: T0 + i * 864e5, finishedAt: T0 + i * 864e5 + m * 6e4, seed: 1000 + i,
}))
