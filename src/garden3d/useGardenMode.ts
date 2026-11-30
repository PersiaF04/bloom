import { useCallback, useEffect, useState } from 'react'
import type { CapabilityDecision, GardenMode } from '../wave2/contracts'
import type { StorageError } from '../contracts'
import { usePreferences } from '../settings/preferences'
import { decideMode, detectWebgl, readStoredMode, reasonText, writeStoredMode } from './policy'

const QUERY = '(prefers-reduced-motion: reduce)'
const motionQuery = () => (typeof matchMedia === 'function' ? matchMedia(QUERY) : null)

export interface GardenModeState extends CapabilityDecision {
  /** Plain-language explanation when 2D is forced or chosen; null in 3D. */
  message: string | null
  setPreferred: (m: GardenMode) => void
  /** Saved override, else the OS. Drives calm 3D; never forces 2D. */
  reducedMotion: boolean
  /** Read/save failure; the choice still applies this visit. */
  storageError: { error: StorageError; message: string } | null
}

export function useGardenMode(): GardenModeState {
  const [systemReduced, setReduced] = useState(() => motionQuery()?.matches ?? false)
  const [webgl] = useState(detectWebgl)
  const [stored, setStored] = useState(readStoredMode)
  const [modeFailed, setModeFailed] = useState(false)
  const { preferences: { motion }, error: prefError } = usePreferences()
  const reducedMotion = motion === 'system' ? systemReduced : motion === 'reduced'

  useEffect(() => {
    const q = motionQuery()
    if (!q) return
    const on = (e: MediaQueryListEvent) => setReduced(e.matches)
    q.addEventListener('change', on)
    return () => q.removeEventListener('change', on)
  }, [])

  const setPreferred = useCallback((m: GardenMode) => {
    setModeFailed(!writeStoredMode(m))
    setStored(m)
  }, [])

  const nav = navigator as Navigator & { deviceMemory?: number }
  const d = decideMode({ reducedMotion, webgl, hardwareConcurrency: nav.hardwareConcurrency, deviceMemory: nav.deviceMemory, stored })
  const storageError = prefError ?? (modeFailed ? { error: 'unavailable' as const, message: 'Your view choice could not be saved.' } : null)
  return { ...d, message: reasonText(d.reason), setPreferred, reducedMotion, storageError }
}
