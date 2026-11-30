import { useEffect, useRef } from 'react'
import { growProgress, growScale, newlyCompleted, swayAngle, type Vec3 } from './motion'

export interface PlantFrame { sway: number; scale: Vec3 }

/**
 * Drives per-frame sway and grow for plant ids. Stored plants seen before `hydrated`
 * never animate; only ids that appear afterwards grow. No frames run under reduced motion.
 */
export function usePlantMotion(
  ids: readonly string[],
  hydrated: boolean,
  reduced: boolean,
  onFrame: (frames: ReadonlyMap<string, PlantFrame>) => void,
): void {
  const known = useRef(new Set<string>())
  const born = useRef(new Map<string, number>())
  const cb = useRef(onFrame)
  cb.current = onFrame

  useEffect(() => {
    for (const id of newlyCompleted(known.current, ids, hydrated)) {
      if (!reduced) born.current.set(id, performance.now())
    }
    ids.forEach((id) => known.current.add(id))
  }, [ids, hydrated, reduced])

  useEffect(() => {
    if (reduced) {
      cb.current(new Map(ids.map((id) => [id, { sway: 0, scale: [1, 1, 1] as Vec3 }])))
      return
    }
    let raf = 0
    const t0 = performance.now()
    const tick = (now: number) => {
      const frames = new Map<string, PlantFrame>()
      ids.forEach((id, i) => {
        const b = born.current.get(id)
        const k = b === undefined ? 1 : growProgress(now, b)
        if (k >= 1) born.current.delete(id)
        frames.set(id, { sway: swayAngle((now - t0) / 1000, i, false), scale: growScale(k) })
      })
      cb.current(frames)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [ids, reduced])
}
