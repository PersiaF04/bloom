import { useCallback, useEffect, useRef, useState } from 'react'
import type { Session, StorageError, TimerState } from '../contracts'
import { loadSessions, saveSession } from '../storage'
import { initialPhase, timerReducer, type PhaseEvent, type TimerPhase } from '../timer'

export interface FocusOptions {
  now?: () => number
  debug?: boolean
  tickMs?: number
  /** Seed source for new sessions. */
  seed?: () => number
}

export interface FocusError { error: StorageError; message: string }

export function useFocus(opts: FocusOptions = {}) {
  const { now = Date.now, debug = false, tickMs = 250, seed = () => Math.floor(Math.random() * 2 ** 31) } = opts
  const [phase, setPhase] = useState<TimerPhase>(initialPhase)
  const [paused, setPaused] = useState(false)
  const [sessions, setSessions] = useState<Session[]>([])
  const [error, setError] = useState<FocusError | null>(null)
  const phaseRef = useRef<TimerPhase>(initialPhase)
  const minutesRef = useRef(0)
  const pausedAtRef = useRef<number | null>(null)
  const optsRef = useRef({ now, seed })
  optsRef.current = { now, seed }

  useEffect(() => {
    const r = loadSessions()
    if (r.ok) setSessions(r.value)
    else setError({ error: r.error, message: r.message })
  }, [])

  const apply = useCallback((event: PhaseEvent) => {
    const prev = phaseRef.current
    const next = timerReducer(prev, event)
    if (next === prev) return
    phaseRef.current = next
    setPhase(next)
    if (prev.status === 'running' && next.status === 'finished' && prev.startedAt !== null) {
      const s: Session = {
        id: `${prev.startedAt}-${minutesRef.current}`,
        minutes: minutesRef.current,
        startedAt: prev.startedAt,
        finishedAt: prev.startedAt + prev.durationMs,
        seed: optsRef.current.seed(),
      }
      const saved = saveSession(s)
      if (saved.ok) setSessions((list) => [...list, s])
      else setError({ error: saved.error, message: saved.message })
    }
  }, [])

  const running = phase.status === 'running' && !paused
  useEffect(() => {
    if (!running) return
    const id = setInterval(() => apply({ type: 'tick', at: optsRef.current.now() }), tickMs)
    return () => clearInterval(id)
  }, [running, tickMs, apply])

  const start = useCallback((minutes: number) => {
    minutesRef.current = minutes
    pausedAtRef.current = null
    setPaused(false)
    setError(null)
    apply({ type: 'start', at: optsRef.current.now(), minutes, debug })
  }, [apply, debug])

  const pause = useCallback(() => {
    if (phaseRef.current.status !== 'running' || pausedAtRef.current !== null) return
    pausedAtRef.current = optsRef.current.now()
    setPaused(true)
  }, [])

  const resume = useCallback(() => {
    const p = phaseRef.current
    if (pausedAtRef.current === null || p.startedAt === null) return
    const shifted = { ...p, startedAt: p.startedAt + (optsRef.current.now() - pausedAtRef.current) }
    pausedAtRef.current = null
    phaseRef.current = shifted
    setPhase(shifted)
    setPaused(false)
  }, [])

  const cancel = useCallback(() => {
    pausedAtRef.current = null
    setPaused(false)
    apply({ type: 'abandon', at: optsRef.current.now() })
  }, [apply])

  const state: TimerState = {
    status: phase.status === 'running' ? (paused ? 'paused' : 'running') : phase.status === 'finished' ? 'done' : 'idle',
    minutes: minutesRef.current,
    startedAt: phase.startedAt,
    elapsed: Math.round(phase.progress * phase.durationMs),
  }
  return { state, phase, sessions, error, start, pause, resume, cancel }
}
