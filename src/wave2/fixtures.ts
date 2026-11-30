import type { Session } from '../contracts'
import type { AbandonedAttempt, CapabilityInput, Placement } from './contracts'

const T0 = new Date(2026, 10, 23, 9).getTime()
export const fixtureSessions: Session[] = [15, 25, 50].map((m, i) => ({
  id: `fx-${i + 1}`, minutes: m, startedAt: T0 + i * 864e5, finishedAt: T0 + i * 864e5 + m * 6e4, seed: 100 + i,
}))
export const fixturePlacements: Placement[] = fixtureSessions.map((s, i) => ({
  sessionId: s.id, x: i - 1, z: (i % 2) - 0.5, rotation: i * 0.7, pin: i + 1,
}))
export const fixtureAbandoned: AbandonedAttempt = { id: 'fx-ab-1', plannedMinutes: 25, startedAt: T0, abandonedAt: T0 + 3e5, seed: 7 }
export const capableInput: CapabilityInput = { reducedMotion: false, webgl: true, hardwareConcurrency: 8, deviceMemory: 8 }
