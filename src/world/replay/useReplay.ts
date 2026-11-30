import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReplayControls, ReplayState, WorldPlant } from '../contracts'
import { advance, clampClock, replayRange } from './engine'

/** In-memory time-lapse only: never writes storage, never touches the focus timer, selection or camera. */
export function useReplay(plants: readonly WorldPlant[], now: number): ReplayState & ReplayControls {
  const { start, end } = useMemo(() => replayRange(plants, now), [plants, now])
  const [s, setS] = useState({ active: false, playing: false, clock: end })
  const raf = useRef(0)
  const clock = s.active ? clampClock(s.clock, start, end) : end

  useEffect(() => {
    if (!s.playing) return
    let last = performance.now()
    const tick = (t: number) => {
      const dt = t - last
      last = t
      setS((p) => {
        const c = advance(p.clock, dt, start, end)
        return { ...p, clock: c, playing: c < end }
      })
      raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf.current)
  }, [s.playing, start, end])

  const play = useCallback(() => setS((p) => ({ active: true, playing: true, clock: p.active && p.clock < end ? p.clock : start })), [start, end])
  const pause = useCallback(() => setS((p) => ({ ...p, playing: false })), [])
  const seek = useCallback((c: number) => setS({ active: true, playing: false, clock: clampClock(c, start, end) }), [start, end])
  const exit = useCallback(() => setS({ active: false, playing: false, clock: end }), [end])
  return { active: s.active, playing: s.playing, clock, start, end, play, pause, seek, exit }
}
