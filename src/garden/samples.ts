import type { Session } from '../contracts'

/** Demo garden: clearly marked sample data. Never save it or feed it to computeStats. */
export const DEMO_LABEL = 'Demo garden (sample plants, not your sessions)'

const T0 = new Date(2026, 0, 5, 9).getTime()

export const demoSessions: Session[] = [25, 50, 15].map((m, i) => ({
  id: 'demo-' + (i + 1), minutes: m, startedAt: T0 + i * 864e5, finishedAt: T0 + i * 864e5 + m * 6e4, seed: 9000 + i,
}))

export const isDemoSession = (s: Session): boolean => s.id.startsWith('demo-')

/** Drop demo sessions before saving or computing stats. */
export const withoutDemo = (sessions: Session[]): Session[] => sessions.filter((s) => !isDemoSession(s))
