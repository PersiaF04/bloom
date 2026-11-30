import { MAX_MEMBERS, MAX_PLANTS, PAGE_SIZE } from './contracts.js'
import type { Member, SharedPlant, TeamStore } from './contracts.js'
import { StoreUnavailableError } from './server.js'

/** The slice of @upstash/redis this adapter uses, so tests can inject a fake. */
export interface RedisLike {
  set(key: string, value: string | number, opts: { nx: true; ex: number }): Promise<unknown>
  exists(key: string): Promise<number>
  hset(key: string, fields: Record<string, unknown>): Promise<unknown>
  hsetnx(key: string, field: string, value: unknown): Promise<number>
  hget(key: string, field: string): Promise<unknown>
  hgetall(key: string): Promise<Record<string, unknown> | null>
  hlen(key: string): Promise<number>
  incr(key: string): Promise<number>
  zadd(key: string, entry: { score: number; member: string }): Promise<unknown>
  zcard(key: string): Promise<number>
  zrange(key: string, min: string, max: string, opts: { byScore: true; offset: number; count: number; withScores: true }): Promise<unknown[]>
  expire(key: string, seconds: number): Promise<unknown>
}

/** Teams expire after 90 days without activity: every write slides the expiry of all of a team's keys. */
export const TEAM_TTL_SECONDS = 90 * 24 * 60 * 60

interface StoredMember { displayName: string; joinedAt: number; secretHash: string }

/** The client auto-parses JSON; accept raw strings too. */
function parse<T>(v: unknown): T | null {
  if (v === null || v === undefined) return null
  if (typeof v !== 'string') return v as T
  try { return JSON.parse(v) as T } catch { return null }
}

function sameHash(a: string, b: string): boolean {
  let diff = a.length ^ b.length
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0)
  return diff === 0
}

/**
 * Redis layout per team (all keys share the TTL):
 *  t:{code}:meta    string  createdAt (SET NX decides who owns the code)
 *  t:{code}:members hash    memberId -> {displayName, joinedAt, secretHash}
 *  t:{code}:plants  zset    SharedPlant JSON scored by an increasing cursor
 *  t:{code}:seq     string  INCR counter that issues cursors
 *  t:{code}:seen    hash    `${memberId}:${sessionId}` -> 1; HSETNX makes addPlant idempotent
 */
export function createRedisStore(redis: RedisLike, newId: () => string = () => crypto.randomUUID()): TeamStore {
  const k = (code: string, part: string) => `t:${code}:${part}`
  const touch = (code: string) => Promise.all(['meta', 'members', 'plants', 'seq', 'seen'].map((p) => redis.expire(k(code, p), TEAM_TTL_SECONDS)))
  const exists = async (code: string) => (await redis.exists(k(code, 'meta'))) === 1

  const store: TeamStore = {
    async createTeam(code, now) {
      return (await redis.set(k(code, 'meta'), now, { nx: true, ex: TEAM_TTL_SECONDS })) !== null
    },
    async join(code, displayName, now, secretHash) {
      if (!(await exists(code)) || (await redis.hlen(k(code, 'members'))) >= MAX_MEMBERS) return null
      const member: Member = { id: newId(), displayName, joinedAt: now }
      const stored: StoredMember = { displayName, joinedAt: now, secretHash }
      await redis.hset(k(code, 'members'), { [member.id]: JSON.stringify(stored) })
      await touch(code)
      return member
    },
    async addPlant(code, plant, secretHash) {
      if (!(await exists(code))) return 'not-found'
      const member = parse<StoredMember>(await redis.hget(k(code, 'members'), plant.memberId))
      if (!member) return 'not-member'
      if (!sameHash(member.secretHash, secretHash)) return 'bad-secret'
      if ((await redis.zcard(k(code, 'plants'))) >= MAX_PLANTS) return 'full'
      if ((await redis.hsetnx(k(code, 'seen'), `${plant.memberId}:${plant.sessionId}`, 1)) === 0) return 'duplicate'
      const cursor = await redis.incr(k(code, 'seq'))
      const shared: SharedPlant = { ...plant, displayName: member.displayName }
      await redis.zadd(k(code, 'plants'), { score: cursor, member: JSON.stringify(shared) })
      await touch(code)
      return 'ok'
    },
    async plantsSince(code, cursor) {
      if (!(await exists(code))) return null
      const [rows, raw] = await Promise.all([
        redis.zrange(k(code, 'plants'), `(${cursor}`, '+inf', { byScore: true, offset: 0, count: PAGE_SIZE + 1, withScores: true }),
        redis.hgetall(k(code, 'members')),
      ])
      const plants: SharedPlant[] = []
      let next = cursor
      for (let i = 0; i + 1 < rows.length && plants.length < PAGE_SIZE; i += 2) {
        const plant = parse<SharedPlant>(rows[i])
        if (plant) plants.push(plant)
        next = Number(rows[i + 1])
      }
      const members = Object.entries(raw ?? {}).flatMap(([id, v]) => {
        const m = parse<StoredMember>(v)
        return m ? [{ id, displayName: m.displayName, joinedAt: m.joinedAt }] : []
      }).sort((a, b) => a.joinedAt - b.joinedAt)
      return { members, plants, cursor: next, more: rows.length / 2 > PAGE_SIZE }
    },
  }
  // Any Redis failure is a 503, never a 500 and never an echo of the client's error text.
  return Object.fromEntries(Object.entries(store).map(([name, fn]) => [name, async (...args: unknown[]) => {
    try { return await (fn as (...a: unknown[]) => Promise<unknown>)(...args) } catch { throw new StoreUnavailableError('redis request failed') }
  }])) as unknown as TeamStore
}
