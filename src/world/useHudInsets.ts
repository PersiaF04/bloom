import { useEffect, useState, type RefObject } from 'react'
import { NO_INSETS, type Insets } from './camera/math'

const px = (n: number) => Math.max(0, Math.round(n))

/** Pixels of HUD (top bar, seed tray) that cover the world stage, measured from the live layout. Stays 0/0 while the
 *  board keeps them in their own rows; becomes non-zero when a layout overlays them. */
export function hudInsets(stage: DOMRect, covers: { top?: DOMRect | null; bottom?: DOMRect | null }): Insets {
  const across = (r?: DOMRect | null) => !!r && r.left < stage.right && r.right > stage.left // beside the stage is not over it
  const { top, bottom } = covers
  return {
    top: top && across(top) && top.bottom > stage.top ? px(Math.min(top.bottom, stage.bottom) - stage.top) : 0,
    bottom: bottom && across(bottom) && bottom.top < stage.bottom ? px(stage.bottom - Math.max(bottom.top, stage.top)) : 0,
  }
}

/** Measures the HUD over the stage inside `root`, and re-measures whenever the stage, bar or tray resize. */
export function useHudInsets(root: RefObject<HTMLElement | null>): Insets {
  const [insets, setInsets] = useState<Insets>(NO_INSETS)
  useEffect(() => {
    const el = root.current
    if (!el) return
    const measure = () => {
      const stage = el.querySelector('.ws-stage'), top = el.querySelector('.ws-top'), tray = el.querySelector('.ws-tray')
      if (!stage) return
      const next = hudInsets(stage.getBoundingClientRect(), { top: top?.getBoundingClientRect(), bottom: tray?.getBoundingClientRect() })
      setInsets((p) => (p.top === next.top && p.bottom === next.bottom ? p : next))
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    el.querySelectorAll('.ws-stage, .ws-top, .ws-tray').forEach((n) => ro.observe(n))
    return () => ro.disconnect()
  }, [root])
  return insets
}
