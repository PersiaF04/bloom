/** Web-standard handlers behind api/team/*; the api files only pick the store and the route. */
import { MAX_BODY_BYTES, TEAM_CODE_ALPHABET, TEAM_CODE_LENGTH } from './contracts.js'
import type { TeamStore } from './contracts.js'
import { isTeamCode, parseCursor, parseJoin, parsePlant } from './validate.js'

export class StoreUnavailableError extends Error {}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })
const fail = (status: number, error: string) => json(status, { error })

/** Reads a JSON body no larger than MAX_BODY_BYTES; a string error code when it is not. */
async function readJson(req: Request): Promise<unknown | 'too-large' | 'bad-json'> {
  if (Number(req.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) return 'too-large'
  const text = await req.text()
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) return 'too-large'
  try { return JSON.parse(text) } catch { return 'bad-json' }
}

/** 256-bit random member secret, base64url. Returned once at join, never listed. */
export function newMemberSecret(random: (bytes: Uint8Array) => Uint8Array = (b) => crypto.getRandomValues(b)): string {
  return btoa(String.fromCharCode(...random(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** SHA-256 hex; sufficient for a high-entropy random secret. */
export async function hashSecret(secret: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret))
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export function newTeamCode(random: (bytes: Uint8Array) => Uint8Array = (b) => crypto.getRandomValues(b)): string {
  const n = TEAM_CODE_ALPHABET.length
  let code = ''
  while (code.length < TEAM_CODE_LENGTH) {
    for (const byte of random(new Uint8Array(16))) {
      if (byte < 256 - (256 % n) && code.length < TEAM_CODE_LENGTH) code += TEAM_CODE_ALPHABET[byte % n] // no modulo bias
    }
  }
  return code
}

/** The `:code` segment of /api/team/:code/<action>, or null. */
export function codeFromUrl(url: string): string | null {
  const match = /\/api\/team\/([^/]+)\/(?:join|plants)\/?$/.exec(new URL(url).pathname)
  return match && isTeamCode(match[1]) ? match[1] : null
}

async function guard(run: () => Promise<Response>): Promise<Response> {
  try { return await run() } catch (err) {
    return err instanceof StoreUnavailableError ? fail(503, 'store-unavailable') : fail(500, 'server-error')
  }
}

export const createTeam = (store: TeamStore, now = Date.now()) => guard(async () => {
  for (let tries = 0; tries < 5; tries++) {
    const code = newTeamCode()
    if (await store.createTeam(code, now)) return json(201, { code })
  }
  return fail(503, 'code-collision')
})

export const joinTeam = (req: Request, store: TeamStore, now = Date.now()) => guard(async () => {
  const code = codeFromUrl(req.url)
  if (!code) return fail(400, 'invalid-code')
  const body = await readJson(req)
  if (body === 'too-large') return fail(413, 'too-large')
  const input = body === 'bad-json' ? null : parseJoin(body)
  if (!input) return fail(400, 'invalid-name')
  const secret = newMemberSecret()
  const member = await store.join(code, input.displayName, now, await hashSecret(secret))
  return member ? json(201, { memberId: member.id, secret }) : fail(404, 'team-not-found-or-full')
})

const PLANT_STATUS = { ok: 201, duplicate: 200, 'not-found': 404, 'not-member': 403, 'bad-secret': 403, full: 409 } as const

export const addPlant = (req: Request, store: TeamStore, now = Date.now()) => guard(async () => {
  const code = codeFromUrl(req.url)
  if (!code) return fail(400, 'invalid-code')
  const body = await readJson(req)
  if (body === 'too-large') return fail(413, 'too-large')
  const input = body === 'bad-json' ? null : parsePlant(body, now)
  if (!input) return fail(400, 'invalid-plant')
  const { shareTask: _omit, secret, ...plant } = input // eslint-disable-line @typescript-eslint/no-unused-vars
  const result = await store.addPlant(code, plant, await hashSecret(secret))
  return result === 'ok' || result === 'duplicate' ? json(PLANT_STATUS[result], { ok: true }) : fail(PLANT_STATUS[result], result)
})

export const listPlants = (req: Request, store: TeamStore) => guard(async () => {
  const code = codeFromUrl(req.url)
  if (!code) return fail(400, 'invalid-code')
  const cursor = parseCursor(new URL(req.url).searchParams.get('since'))
  if (cursor === null) return fail(400, 'invalid-cursor')
  const snapshot = await store.plantsSince(code, cursor)
  return snapshot ? json(200, snapshot) : fail(404, 'not-found')
})
