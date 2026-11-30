import type { Session, StorageResult } from '../contracts'
import { STORAGE_KEY } from '../storage'
import { ABANDONED_KEY, type AbandonedAttempt } from '../wave2/contracts'
import { BACKUP_VERSION, DEFAULT_PREFERENCES, PREFERENCES_KEY, TASK_NAME_MAX, TASK_NAMES_KEY } from '../world/contracts'
import type { BackupFile, Preferences, TaskNames } from '../world/contracts'

export const MAX_BACKUP_BYTES = 5_000_000
const KEYS = [STORAGE_KEY, ABANDONED_KEY, TASK_NAMES_KEY, PREFERENCES_KEY] as const // only these are ever touched
const fail = (error: 'unavailable' | 'corrupt' | 'quota', message: string): StorageResult<never> => ({ ok: false, error, message })
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0
const rec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const unique = (xs: { id: string }[]) => new Set(xs.map((x) => x.id)).size === xs.length

const isSession = (v: unknown): v is Session =>
  rec(v) && typeof v.id === 'string' && v.id !== '' && ['minutes', 'startedAt', 'finishedAt', 'seed'].every((k) => num(v[k])) && (v.finishedAt as number) >= (v.startedAt as number)
const isAttempt = (v: unknown): v is AbandonedAttempt =>
  rec(v) && typeof v.id === 'string' && v.id !== '' && ['plannedMinutes', 'startedAt', 'abandonedAt', 'seed'].every((k) => num(v[k])) && (v.abandonedAt as number) >= (v.startedAt as number)
const isPrefs = (v: unknown): v is Preferences =>
  rec(v) && typeof v.sound === 'boolean' && (v.motion === 'system' || v.motion === 'reduced' || v.motion === 'full')
const isNames = (v: unknown): v is TaskNames =>
  rec(v) && Object.values(v).every((n) => typeof n === 'string' && n.length <= TASK_NAME_MAX)

function parse<T>(raw: string | null, pick: (o: unknown) => T | undefined, fallback: T): T {
  if (raw === null) return fallback
  try {
    return pick(JSON.parse(raw)) ?? fallback
  } catch {
    return fallback
  }
}

/** Snapshot of stored Bloom data; unreadable or invalid pieces fall back to empty/defaults. */
export function exportBackup(): BackupFile {
  const get = (k: string) => {
    try {
      return window.localStorage.getItem(k)
    } catch {
      return null
    }
  }
  const list = <T>(key: string, field: string, ok: (v: unknown) => v is T) =>
    parse<T[]>(get(key), (o) => (rec(o) && Array.isArray(o[field]) && o[field].every(ok) ? (o[field] as T[]) : undefined), [])
  return {
    version: BACKUP_VERSION,
    exportedAt: Date.now(),
    sessions: list(STORAGE_KEY, 'sessions', isSession),
    attempts: list(ABANDONED_KEY, 'attempts', isAttempt),
    taskNames: parse<TaskNames>(get(TASK_NAMES_KEY), (o) => (isNames(o) ? o : undefined), {}),
    preferences: parse<Preferences>(get(PREFERENCES_KEY), (o) => (isPrefs(o) ? o : undefined), DEFAULT_PREFERENCES),
  }
}

/** Writes every key (null removes), restoring the previous values if any write fails. */
function commit(next: Record<string, string | null>): StorageResult<void> {
  let store: Storage
  try {
    store = window.localStorage
  } catch {
    return fail('unavailable', 'Storage is blocked in this browser.')
  }
  const prev: Record<string, string | null> = {}
  const apply = (k: string, v: string | null) => (v === null ? store.removeItem(k) : store.setItem(k, v))
  try {
    for (const k of KEYS) prev[k] = store.getItem(k)
    for (const k of KEYS) apply(k, next[k] ?? null)
    return { ok: true, value: undefined }
  } catch (e) {
    const name = (e as { name?: unknown } | null)?.name
    const error = name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED' ? 'quota' : 'unavailable'
    const stuck: string[] = []
    for (const k of KEYS) {
      if (!(k in prev)) continue
      try {
        apply(k, prev[k])
      } catch {
        stuck.push(k)
      }
    }
    return fail(error, stuck.length ? `Nothing could be saved, and ${stuck.length} item(s) could not be put back (${stuck.join(', ')}). Export first if you can.` : 'Nothing was changed: storage could not be written.')
  }
}

/** Validates everything before the first write; unrelated localStorage keys are never touched. */
export function importBackup(json: string): StorageResult<void> {
  if (typeof json !== 'string' || json.length > MAX_BACKUP_BYTES) return fail('corrupt', 'This backup file is too large.')
  let b: unknown
  try {
    b = JSON.parse(json)
  } catch {
    return fail('corrupt', 'This file is not valid JSON.')
  }
  if (!rec(b) || b.version !== BACKUP_VERSION) return fail('corrupt', 'This backup has an unknown version.')
  if (!num(b.exportedAt)) return fail('corrupt', 'This backup has an invalid date.')
  if (!Array.isArray(b.sessions) || !b.sessions.every(isSession) || !unique(b.sessions)) return fail('corrupt', 'The sessions in this backup are invalid or repeated.')
  if (!Array.isArray(b.attempts) || !b.attempts.every(isAttempt) || !unique(b.attempts)) return fail('corrupt', 'The attempts in this backup are invalid or repeated.')
  if (!isNames(b.taskNames)) return fail('corrupt', 'The task names in this backup are invalid.')
  if (!isPrefs(b.preferences)) return fail('corrupt', 'The preferences in this backup are invalid.')
  return commit({
    [STORAGE_KEY]: JSON.stringify({ version: 1, sessions: b.sessions }),
    [ABANDONED_KEY]: JSON.stringify({ version: 1, attempts: b.attempts }),
    [TASK_NAMES_KEY]: JSON.stringify(b.taskNames),
    [PREFERENCES_KEY]: JSON.stringify(b.preferences),
  })
}

/** Removes the garden's data and preferences; the caller confirms with the user first. */
export function resetGarden(): StorageResult<void> {
  return commit({})
}
