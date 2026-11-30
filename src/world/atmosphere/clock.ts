import { useEffect, useState } from 'react'

export const CLOCK_TICK_MS = 60_000

/** Fractional local hour 0..24 from real local time. */
export const localHour = (d: Date = new Date()) => d.getHours() + d.getMinutes() / 60

/** Local hour that refreshes every minute and immediately when the tab becomes visible again. */
export function useLocalHour(now: () => Date = () => new Date()): number {
  const [hour, setHour] = useState(() => localHour(now()))
  useEffect(() => {
    const tick = () => setHour(localHour(now()))
    const id = setInterval(tick, CLOCK_TICK_MS)
    const onVisible = () => { if (document.visibilityState === 'visible') tick() }
    document.addEventListener('visibilitychange', onVisible)
    tick()
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVisible) }
  }, [now])
  return hour
}
