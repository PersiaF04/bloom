import { useCallback, useEffect, useState } from 'react'
import type { StorageError, StorageResult } from '../contracts'
import { DEFAULT_PREFERENCES, PREFERENCES_KEY, type Preferences } from '../world/contracts'

const fail = (error: StorageError, message: string): StorageResult<never> => ({ ok: false, error, message })
const listeners = new Set<() => void>()

export function loadPreferences(): StorageResult<Preferences> {
  let raw: string | null
  try { raw = localStorage.getItem(PREFERENCES_KEY) } catch { return fail('unavailable', 'Settings could not be read.') }
  if (raw === null) return { ok: true, value: DEFAULT_PREFERENCES }
  try {
    const p = JSON.parse(raw) as Partial<Preferences>
    if (typeof p !== 'object' || p === null || Array.isArray(p)) throw new Error('shape')
    return { ok: true, value: {
      sound: typeof p.sound === 'boolean' ? p.sound : DEFAULT_PREFERENCES.sound,
      motion: p.motion === 'reduced' || p.motion === 'full' ? p.motion : 'system',
    } }
  } catch { return fail('corrupt', 'Saved settings were unreadable.') }
}

export function savePreferences(p: Preferences): StorageResult<void> {
  try { localStorage.setItem(PREFERENCES_KEY, JSON.stringify(p)) } catch (e) {
    return (e as { name?: string })?.name === 'QuotaExceededError' ? fail('quota', 'Storage is full.') : fail('unavailable', 'Settings could not be saved.')
  }
  listeners.forEach((l) => l())
  return { ok: true, value: undefined }
}

// Live across tabs; a failed save still applies for this visit.
export function usePreferences() {
  const first = loadPreferences()
  const [preferences, setPrefs] = useState<Preferences>(first.ok ? first.value : DEFAULT_PREFERENCES)
  const [error, setError] = useState<{ error: StorageError; message: string } | null>(first.ok ? null : first)
  useEffect(() => {
    const sync = () => { const r = loadPreferences(); if (r.ok) { setPrefs(r.value); setError(null) } else setError(r) }
    const onStorage = (e: StorageEvent) => { if (e.key === null || e.key === PREFERENCES_KEY) sync() }
    listeners.add(sync)
    window.addEventListener('storage', onStorage)
    return () => { listeners.delete(sync); window.removeEventListener('storage', onStorage) }
  }, [])
  const update = useCallback((patch: Partial<Preferences>) => {
    const next = { ...preferences, ...patch }
    const r = savePreferences(next)
    if (!r.ok) { setPrefs(next); setError(r) }
  }, [preferences])
  return { preferences, error, update }
}
