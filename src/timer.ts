/** Pure timestamp-based timer reducer. Times are epoch ms. */
export type PhaseStatus = 'idle' | 'running' | 'finished' | 'wilted'

export interface TimerPhase {
  status: PhaseStatus
  durationMs: number
  startedAt: number | null
  progress: number // clamped 0..1
}

export type PhaseEvent =
  | { type: 'start'; at: number; minutes: number; debug?: boolean }
  | { type: 'tick'; at: number }
  | { type: 'finish'; at: number }
  | { type: 'abandon'; at: number }

export const MINUTE_MS = 60000
export const DEBUG_MINUTE_MS = 1000

export const initialPhase: TimerPhase = { status: 'idle', durationMs: 0, startedAt: null, progress: 0 }

export function durationFor(minutes: number, debug = false): number {
  return Math.max(0, minutes) * (debug ? DEBUG_MINUTE_MS : MINUTE_MS)
}

export function progressAt(state: TimerPhase, at: number): number {
  if (state.startedAt === null || state.durationMs <= 0) return 0
  const p = (at - state.startedAt) / state.durationMs
  return Math.min(1, Math.max(0, p))
}

export function timerReducer(state: TimerPhase, event: PhaseEvent): TimerPhase {
  switch (event.type) {
    case 'start': {
      if (state.status === 'running') return state
      const durationMs = durationFor(event.minutes, event.debug)
      if (durationMs <= 0) return state
      return { status: 'running', durationMs, startedAt: event.at, progress: 0 }
    }
    case 'tick': {
      if (state.status !== 'running') return state
      const progress = progressAt(state, event.at)
      if (progress >= 1) return { ...state, status: 'finished', progress: 1 }
      return progress === state.progress ? state : { ...state, progress }
    }
    case 'finish': {
      if (state.status !== 'running') return state
      // Early finish is ignored; the timer only completes once fully elapsed.
      if (progressAt(state, event.at) < 1) return state
      return { ...state, status: 'finished', progress: 1 }
    }
    case 'abandon': {
      if (state.status !== 'running') return state
      return { ...state, status: 'wilted', progress: progressAt(state, event.at) }
    }
  }
}
