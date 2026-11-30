import type { StorageError, StorageResult } from '../contracts'
import { ABANDONED_KEY, type AbandonedAttempt } from '../wave2/contracts'

const VERSION = 1

const fail = (error: StorageError, message: string): StorageResult<never> => ({ ok: false, error, message })

const isAttempt = (v: unknown): v is AbandonedAttempt => {
  if (typeof v !== 'object' || v === null) return false
  const a = v as Record<string, unknown>
  return (
    typeof a.id === 'string' &&
    ['plannedMinutes', 'startedAt', 'abandonedAt', 'seed'].every((k) => typeof a[k] === 'number' && Number.isFinite(a[k]))
  )
}

const isQuota = (e: unknown) => {
  const name = (e as { name?: unknown } | null)?.name
  return name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED'
}

function getStore(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

/** Absent data is an empty list; unreadable or invalid data is an error. Never touches bloom:sessions. */
export function loadAttempts(): StorageResult<AbandonedAttempt[]> {
  const store = getStore()
  if (!store) return fail('unavailable', 'Storage is blocked in this browser.')
  let raw: string | null
  try {
    raw = store.getItem(ABANDONED_KEY)
  } catch {
    return fail('unavailable', 'Storage could not be read.')
  }
  if (raw === null) return { ok: true, value: [] }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return fail('corrupt', 'Saved attempts are not valid JSON.')
  }
  const env = parsed as { version?: unknown; attempts?: unknown } | null
  if (!env || typeof env !== 'object' || env.version !== VERSION || !Array.isArray(env.attempts)) {
    return fail('corrupt', 'Saved attempts have an unknown format.')
  }
  if (!env.attempts.every(isAttempt)) return fail('corrupt', 'Saved attempts contain invalid records.')
  return { ok: true, value: env.attempts }
}

/** Appends one attempt; fails with the load error rather than overwriting corrupt data. */
export function saveAttempt(a: AbandonedAttempt): StorageResult<void> {
  const current = loadAttempts()
  if (!current.ok) return current
  const store = getStore()
  if (!store) return fail('unavailable', 'Storage is blocked in this browser.')
  try {
    store.setItem(ABANDONED_KEY, JSON.stringify({ version: VERSION, attempts: [...current.value, a] }))
    return { ok: true, value: undefined }
  } catch (e) {
    return isQuota(e) ? fail('quota', 'Storage is full.') : fail('unavailable', 'Storage could not be written.')
  }
}
