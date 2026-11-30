import { TOUR_KEY } from '../world/contracts'
import type { Session } from '../contracts'

export const SAMPLE_LABEL = 'Sample garden'

export const TOUR_STEPS = [
  { title: 'Start a session', body: 'Pick a seed from the tray and press start. Focus until it blooms.' },
  { title: 'Watch it grow', body: 'Your plant grows live as the timer runs. Finish to see it bloom.' },
  { title: 'Look around', body: 'Drag to pan, scroll or pinch to zoom, and tap a plant to see its session.' },
] as const

const store = (): Storage | null => {
  try { return window.localStorage } catch { return null }
}

export const isTourDismissed = (): boolean => {
  try { return store()?.getItem(TOUR_KEY) === '1' } catch { return false }
}
export const setTourDismissed = (on: boolean): void => {
  try { if (on) store()?.setItem(TOUR_KEY, '1'); else store()?.removeItem(TOUR_KEY) } catch { /* storage blocked: tour just shows again */ }
}

/** Step navigation, clamped to the three steps. */
export const clampStep = (step: number, delta: number): number => Math.min(TOUR_STEPS.length - 1, Math.max(0, step + delta))

/** The sample world shows only until the first real session exists or is running. */
export const showSample = (sessions: readonly Session[], activeRunning: boolean): boolean => sessions.length === 0 && !activeRunning

/** Sample plants are never persisted or counted: keep only earned sessions. */
export const earnedOnly = (sessions: readonly Session[]): Session[] => sessions.filter((s) => !s.id.startsWith('sample-'))
