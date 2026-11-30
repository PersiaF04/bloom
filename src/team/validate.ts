/** Strict parsing of untrusted team API input. Each parser returns null on anything unexpected. */
import { TASK_NAME_MAX } from '../world/contracts.js'
import { DISPLAY_NAME_MAX, MAX_MINUTES, SPECIES, TEAM_CODE_ALPHABET, TEAM_CODE_LENGTH } from './contracts.js'
import type { PlantInput } from './contracts.js'

const CODE_RE = new RegExp(`^[${TEAM_CODE_ALPHABET}]{${TEAM_CODE_LENGTH}}$`)
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/
const EARLIEST = Date.UTC(2020, 0, 1)
const SKEW_MS = 24 * 60 * 60 * 1000
const SECRET_RE = /^[A-Za-z0-9_-]{32,64}$/
const PLANT_KEYS = new Set(['memberId', 'secret', 'sessionId', 'minutes', 'species', 'hue', 'at', 'shareTask', 'task'])

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

export const isTeamCode = (v: unknown): v is string => typeof v === 'string' && CODE_RE.test(v)
export const isId = (v: unknown): v is string => typeof v === 'string' && ID_RE.test(v)

/** Removes control characters, collapses whitespace and trims; null if empty or too long. */
export function cleanText(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null
  // eslint-disable-next-line no-control-regex
  const text = v.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim()
  return text.length > 0 && [...text].length <= max ? text : null
}

export function parseJoin(body: unknown): { displayName: string } | null {
  if (!isRecord(body) || Object.keys(body).some((k) => k !== 'displayName')) return null
  const displayName = cleanText(body.displayName, DISPLAY_NAME_MAX)
  return displayName ? { displayName } : null
}

/** Task text is kept only when shareTask is true; otherwise it is dropped, never stored. */
export function parsePlant(body: unknown, now: number): PlantInput | null {
  if (!isRecord(body) || Object.keys(body).some((k) => !PLANT_KEYS.has(k))) return null
  const { memberId, secret, sessionId, minutes, species, hue, at, shareTask, task } = body
  if (!isId(memberId) || !isId(sessionId)) return null
  if (typeof secret !== 'string' || !SECRET_RE.test(secret)) return null
  if (!isNum(minutes) || !Number.isInteger(minutes) || minutes < 1 || minutes > MAX_MINUTES) return null
  if (!SPECIES.includes(species as PlantInput['species'])) return null
  if (!isNum(hue) || hue < 0 || hue >= 360) return null
  if (!isNum(at) || !Number.isInteger(at) || at < EARLIEST || at > now + SKEW_MS) return null
  if (shareTask !== undefined && typeof shareTask !== 'boolean') return null
  const plant: PlantInput = { memberId, secret, sessionId, minutes, species: species as PlantInput['species'], hue, at }
  if (shareTask === true && task !== undefined) {
    const text = cleanText(task, TASK_NAME_MAX)
    if (text === null) return null
    plant.task = text
  }
  return plant
}

/** `since` query value: absent means 0; otherwise a non-negative integer up to 1e9. */
export function parseCursor(v: string | null): number | null {
  if (v === null) return 0
  return /^\d{1,9}$/.test(v) ? Number(v) : null
}
