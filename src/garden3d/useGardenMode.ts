import { useCallback, useEffect, useState } from 'react'
import type { CapabilityDecision, GardenMode } from '../wave2/contracts'
import { decideMode, detectWebgl, readStoredMode, reasonText, writeStoredMode } from './policy'

const QUERY = '(prefers-reduced-motion: reduce)'
const motionQuery = () => (typeof matchMedia === 'function' ? matchMedia(QUERY) : null)

export interface GardenModeState extends CapabilityDecision {
  /** Plain-language explanation when 2D is forced or chosen; null in 3D. */
  message: string | null
  setPreferred: (m: GardenMode) => void
}

export function useGardenMode(): GardenModeState {
  const [reducedMotion, setReduced] = useState(() => motionQuery()?.matches ?? false)
  const [webgl] = useState(detectWebgl)
  const [stored, setStored] = useState(readStoredMode)

  useEffect(() => {
    const q = motionQuery()
    if (!q) return
    const on = (e: MediaQueryListEvent) => setReduced(e.matches)
    q.addEventListener('change', on)
    return () => q.removeEventListener('change', on)
  }, [])

  const setPreferred = useCallback((m: GardenMode) => {
    writeStoredMode(m)
    setStored(m)
  }, [])

  const nav = navigator as Navigator & { deviceMemory?: number }
  const d = decideMode({ reducedMotion, webgl, hardwareConcurrency: nav.hardwareConcurrency, deviceMemory: nav.deviceMemory, stored })
  return { ...d, message: reasonText(d.reason), setPreferred }
}
