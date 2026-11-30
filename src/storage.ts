import type { Session, StorageError, StorageResult } from './contracts'

export const STORAGE_KEY = 'bloom:sessions'
const VERSION = 1

const fail = (error: StorageError, message: string): StorageResult<never> => ({ ok: false, error, message })

const isSession = (v: unknown): v is Session => {
  if (typeof v !== 'object' || v === null) return false
  const s = v as Record<string, unknown>
  return (
    typeof s.id === 'string' &&
    ['minutes', 'startedAt', 'finishedAt', 'seed'].every((k) => typeof s[k] === 'number' && Number.isFinite(s[k]))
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

/** Absent data is an empty list; unreadable or invalid data is an error. */
export function loadSessions(): StorageResult<Session[]> {
  const store = getStore()
  if (!store) return fail('unavailable', 'Storage is blocked in this browser.')
  let raw: string | null
  try {
    raw = store.getItem(STORAGE_KEY)
  } catch {
    return fail('unavailable', 'Storage could not be read.')
  }
  if (raw === null) return { ok: true, value: [] }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return fail('corrupt', 'Saved sessions are not valid JSON.')
  }
  const env = parsed as { version?: unknown; sessions?: unknown } | null
  if (!env || typeof env !== 'object' || env.version !== VERSION || !Array.isArray(env.sessions)) {
    return fail('corrupt', 'Saved sessions have an unknown format.')
  }
  if (!env.sessions.every(isSession)) return fail('corrupt', 'Saved sessions contain invalid records.')
  return { ok: true, value: env.sessions }
}

/** Replaces the stored list in a versioned envelope. */
export function saveSessions(sessions: Session[]): StorageResult<void> {
  const store = getStore()
  if (!store) return fail('unavailable', 'Storage is blocked in this browser.')
  try {
    store.setItem(STORAGE_KEY, JSON.stringify({ version: VERSION, sessions }))
    return { ok: true, value: undefined }
  } catch (e) {
    return isQuota(e) ? fail('quota', 'Storage is full.') : fail('unavailable', 'Storage could not be written.')
  }
}

/** Appends one session (contract entry point); fails with the load error rather than overwriting corrupt data. */
export function saveSession(s: Session): StorageResult<void> {
  const current = loadSessions()
  if (!current.ok) return current
  return saveSessions([...current.value, s])
}
