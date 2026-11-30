import type { StorageError, StorageResult } from '../contracts'
import { TASK_NAME_MAX, TASK_NAMES_KEY } from '../world/contracts'
import type { TaskNames } from '../world/contracts'

const MAX_ENTRIES = 2000
export const FALLBACK_TASK_NAME = 'Focus session'
const fail = (error: StorageError, message: string): StorageResult<never> => ({ ok: false, error, message })
const OK: StorageResult<void> = { ok: true, value: undefined }

/** Plain text only: control chars and runs of whitespace collapse, then trim and cut. Markup stays literal text. */
export function cleanTaskName(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  // eslint-disable-next-line no-control-regex
  return Array.from(raw.replace(/[\u0000-\u001f\u007f\s]+/g, ' ').trim()).slice(0, TASK_NAME_MAX).join('').trim()
}

const store = (): Storage | null => {
  try { return window.localStorage } catch { return null }
}

export function loadTaskNames(): StorageResult<TaskNames> {
  const s = store()
  if (!s) return fail('unavailable', 'Storage is blocked in this browser.')
  let parsed: unknown
  try {
    const raw = s.getItem(TASK_NAMES_KEY)
    if (raw === null) return { ok: true, value: {} }
    parsed = JSON.parse(raw)
  } catch (e) {
    return e instanceof SyntaxError ? fail('corrupt', 'Saved task names are not valid JSON.') : fail('unavailable', 'Storage could not be read.')
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return fail('corrupt', 'Saved task names have an unknown format.')
  }
  const entries = Object.entries(parsed).map(([id, n]) => [id, cleanTaskName(n)] as const)
  return { ok: true, value: Object.fromEntries(entries.filter(([, n]) => n)) }
}

/** Stores a cleaned name for an id; an empty name removes the entry. Oldest entries go past the cap. */
export function saveTaskName(id: string, name: string): StorageResult<void> {
  const s = store()
  if (!s) return fail('unavailable', 'Storage is blocked in this browser.')
  if (!id) return fail('corrupt', 'A task name needs a session id.')
  const cur = loadTaskNames()
  if (!cur.ok && cur.error !== 'corrupt') return cur
  const names = new Map(Object.entries(cur.ok ? cur.value : {}))
  const clean = cleanTaskName(name)
  names.delete(id)
  if (clean) names.set(id, clean)
  const out = Object.fromEntries([...names].slice(-MAX_ENTRIES))
  try {
    s.setItem(TASK_NAMES_KEY, JSON.stringify(out))
    return OK
  } catch (e) {
    const q = (e as { name?: unknown } | null)?.name === 'QuotaExceededError'
    return fail(q ? 'quota' : 'unavailable', q ? 'Storage is full.' : 'Task name could not be saved.')
  }
}

export function taskNameFor(id: string, names: TaskNames, fallback = FALLBACK_TASK_NAME): string {
  return Object.prototype.hasOwnProperty.call(names, id) ? names[id] || fallback : fallback
}

/** Hook for completion/abandonment: saves the pending task text; ignores empty. */
export function captureTask(id: string, pending: string): StorageResult<void> {
  return cleanTaskName(pending) ? saveTaskName(id, pending) : OK
}
