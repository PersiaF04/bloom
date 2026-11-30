import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createAudioEngine, type AudioEngine } from '../audio/engine'
import { captureTask, loadTaskNames } from '../focus/taskMetadata'
import { useFocus, type FocusOptions } from '../focus/useFocus'
import { showSample } from '../onboarding/tour'
import { levelUps } from '../progression/model'
import { usePreferences } from '../settings/preferences'
import type { Session } from '../contracts'
import type { LevelUp, SelectSource, TaskNames, WorldHandle, WorldLayout } from './contracts'
import type { WorldContextValue } from './context'
import { buildWorld, type LiveInput } from './model'
import { useReplay } from './replay/useReplay'

export interface WorldSessionOptions extends FocusOptions {
  /** Pending task text typed on the seed tray; saved against the session on finish or give-up. */
  task?: () => string
  /** Declared remount callback: WorldScreen bumps a key so stored data is re-read after import/reset. */
  remount?: () => void
  audio?: AudioEngine
}
const DAY = 864e5
/** Sample garden: a week of earned-looking sessions that are never saved or counted. */
const sampleSessions = (now: number): Session[] =>
  [25, 50, 15, 25, 25, 50].map((m, i) => ({ id: `sample-${i + 1}`, minutes: m, startedAt: now - (6 - i) * DAY, finishedAt: now - (6 - i) * DAY + m * 6e4, seed: 9000 + i }))

export type WorldSession = ReturnType<typeof useWorldSession>

export function useWorldSession(opts: WorldSessionOptions = {}) {
  const clock = opts.now ?? Date.now
  const liveSeed = useRef(Math.floor(Math.random() * 2 ** 31))
  const focus = useFocus({ ...opts, seed: () => liveSeed.current })
  const { preferences } = usePreferences()
  const [names, setNames] = useState<TaskNames>(() => { const r = loadTaskNames(); return r.ok ? r.value : {} })
  const [now, setNow] = useState(clock)
  const [sel, setSel] = useState<{ id: string | null; source: SelectSource | null }>({ id: null, source: null })
  const [levelUp, setLevelUp] = useState<LevelUp | null>(null)
  const engine = useMemo(() => opts.audio ?? createAudioEngine(), [opts.audio])
  const handle = useRef<WorldHandle | null>(null)
  const layout = useRef<WorldLayout | undefined>(undefined)
  const played = useRef(new Set<string>())
  const lastLevel = useRef<ReturnType<typeof buildWorld>['progression'] | null>(null)
  const optsRef = useRef(opts); optsRef.current = opts
  const { phase, state, sessions, attempts } = focus
  const running = phase.status === 'running'
  const sessionId = running && phase.startedAt !== null ? `${phase.startedAt}-${state.minutes}` : null

  useEffect(() => { // returning to the tab re-reads the wall clock; the reducer stays authoritative
    const onVisible = () => { if (!document.hidden) setNow(clock()) }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [clock])
  useEffect(() => { setNow(clock()) }, [phase, sessions.length, attempts.length, clock])
  useEffect(() => { // one clock for the model while a plant grows
    if (!running) return
    const id = setInterval(() => setNow(clock()), 250)
    return () => clearInterval(id)
  }, [running, clock])

  const sample = showSample(sessions, running) && attempts.length === 0 // any real attempt retires the sample
  const live: LiveInput | null = sessionId === null || phase.startedAt === null ? null : {
    id: sessionId, status: state.status === 'paused' ? 'paused' : 'running', startedAt: phase.startedAt, durationMs: phase.durationMs, seed: liveSeed.current,
    elapsedMs: state.status === 'paused' ? phase.progress * phase.durationMs : Math.min(phase.durationMs, Math.max(0, now - phase.startedAt)),
  }
  const base = useMemo(() => {
    const m = buildWorld({ sessions: sample ? sampleSessions(now) : sessions, attempts, names, active: live, now, sample, prev: layout.current })
    layout.current = m.layout
    return m
  }, [sessions, attempts, names, sample, now, phase, state.status])
  const replay = useReplay(base.plants, base.now)
  const replayed = useMemo(() => replay.active ? buildWorld({ sessions: sample ? sampleSessions(now) : sessions, attempts, names, active: live, now, sample, prev: layout.current, replay: replay.clock }) : base,
    [base, replay.active, replay.clock])
  const model = replayed

  useEffect(() => { // level-up from earned sessions only; the first build is the baseline
    const prev = lastLevel.current
    lastLevel.current = model.progression
    const up = levelUps(prev, model.progression)
    if (up && !played.current.has(`level-${up.to}`)) { played.current.add(`level-${up.to}`); setLevelUp(up); if (preferences.sound) engine.play('levelUp') }
  }, [model.progression, engine, preferences.sound])
  useEffect(() => { // sound follows the preference but only after a user gesture (start/enable below)
    if (!preferences.sound) engine.disable()
  }, [preferences.sound, engine])
  useEffect(() => () => engine.dispose(), [engine])
  const sound = (key: string, sfx: 'plant' | 'bloom') => {
    if (played.current.has(key)) return
    played.current.add(key)
    if (preferences.sound) engine.play(sfx)
  }
  const lastId = useRef<string | null>(null)
  useEffect(() => { // finish/give-up of the live session: save its task name once, bloom once
    if (sessionId) { lastId.current = sessionId; return }
    const id = lastId.current
    if (!id) return
    lastId.current = null
    const done = sessions.some((s) => s.id === id)
    const pending = optsRef.current.task?.() ?? ''
    captureTask(done ? id : `${id}-abandoned`, pending)
    const r = loadTaskNames(); if (r.ok) setNames(r.value)
    if (done) sound(`bloom-${id}`, 'bloom')
  }, [sessionId, sessions])
  const slot = model.active?.slot
  useEffect(() => { if (slot) handle.current?.focus(slot.x, slot.z) }, [slot?.id])

  const start = useCallback((minutes: number) => {
    liveSeed.current = Math.floor(Math.random() * 2 ** 31)
    if (preferences.sound) void engine.enable().then(() => { engine.play('plant') })
    focus.start(minutes)
    setNow(clock())
  }, [focus, engine, preferences.sound, clock])
  const select = useCallback((id: string | null, source: SelectSource = 'world') => {
    setSel({ id, source: id === null ? null : source })
    const p = id === null ? undefined : base.plants.find((x) => x.id === id)
    if (p && source !== 'world') handle.current?.focus(p.slot.x, p.slot.z)
  }, [base.plants])
  const refresh = useCallback(() => {
    const r = loadTaskNames(); setNames(r.ok ? r.value : {})
    setSel({ id: null, source: null }); played.current.clear(); layout.current = undefined
    optsRef.current.remount?.()
  }, [])

  const value: WorldContextValue = {
    model, preferences, replay, handle, refresh,
    selection: { selectedId: sel.id, source: sel.source, select },
  }
  // sessions/attempts feed the 2D fallback; state/durationMs drive the seed tray's countdown.
  return { ...value, sessions, attempts, state, durationMs: phase.durationMs, start, giveUp: focus.cancel, pause: focus.pause, resume: focus.resume, levelUp, dismissLevelUp: () => setLevelUp(null), error: focus.error }
}
