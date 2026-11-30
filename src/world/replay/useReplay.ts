import type { MutableRefObject } from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReplayControls, ReplayState, WorldPlant } from '../contracts'
import { advance, clampClock, replayRange, revealOrder } from './engine'

const PUBLISH_MS = 100 // ~10 Hz slider refresh; visible-set changes publish immediately

/** In-memory time-lapse only: never writes storage, never touches the focus timer, selection or camera. */
export function useReplay(plants: readonly WorldPlant[], now: number): ReplayState & ReplayControls & { clockRef: MutableRefObject<number> } {
  const { start, end } = useMemo(() => replayRange(plants, now), [plants, now])
  const [s, setS] = useState({ active: false, playing: false, clock: end })
  const raf = useRef(0)
  const clock = s.active ? clampClock(s.clock, start, end) : end

  // The live clock lives in a ref advanced by rAF; React state is a throttled snapshot of it.
  const clockRef = useRef(end)
  const ats = useMemo(() => revealOrder(plants).map((p) => p.at), [plants])
  const visibleCount = (c: number) => ats.filter((a) => a <= c).length

  useEffect(() => {
    if (!s.playing) return
    clockRef.current = clampClock(s.clock, start, end)
    let last = performance.now()
    let published = last
    let shown = visibleCount(clockRef.current)
    const tick = (t: number) => {
      const dt = t - last
      last = t
      const c = advance(clockRef.current, dt, start, end)
      clockRef.current = c
      if (c >= end) {
        setS((p) => ({ ...p, clock: end, playing: false }))
        return
      }
      const n = visibleCount(c)
      if (n !== shown || t - published >= PUBLISH_MS) {
        shown = n
        published = t
        setS((p) => ({ ...p, clock: c }))
      }
      raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf.current)
  }, [s.playing, start, end, ats])

  const play = useCallback(() => setS((p) => ({ active: true, playing: true, clock: p.active && p.clock < end ? p.clock : start })), [start, end])
  const pause = useCallback(() => setS((p) => ({ ...p, playing: false })), [])
  const seek = useCallback((c: number) => (clockRef.current = clampClock(c, start, end), setS({ active: true, playing: false, clock: clampClock(c, start, end) })), [start, end])
  const exit = useCallback(() => (clockRef.current = end, setS({ active: false, playing: false, clock: end })), [end])
  return { active: s.active, playing: s.playing, clock, clockRef, start, end, play, pause, seek, exit }
}
