import { describe, expect, it } from 'vitest'
import { MAX_MEMBERS, PAGE_SIZE } from './contracts'
import { createRedisStore, TEAM_TTL_SECONDS, type RedisLike } from './redisStore'
import { StoreUnavailableError } from './server'

/** In-memory stand-in for the Upstash client: no network. */
function fakeRedis() {
  const kv = new Map<string, unknown>()
  const ttl = new Map<string, number>()
  const hash = (k: string) => (kv.get(k) as Map<string, unknown> | undefined) ?? new Map<string, unknown>()
  const zset = (k: string) => (kv.get(k) as { score: number; member: string }[] | undefined) ?? []
  const client: RedisLike = {
    async set(k, v, o) { if (o.nx && kv.has(k)) return null; kv.set(k, v); ttl.set(k, o.ex); return 'OK' },
    async exists(k) { return kv.has(k) ? 1 : 0 },
    async hset(k, f) { const h = hash(k); for (const [a, b] of Object.entries(f)) h.set(a, b); kv.set(k, h) },
    async hsetnx(k, f, v) { const h = hash(k); if (h.has(f)) return 0; h.set(f, v); kv.set(k, h); return 1 },
    async hget(k, f) { return hash(k).get(f) ?? null },
    async hgetall(k) { return kv.has(k) ? Object.fromEntries(hash(k)) : null },
    async hlen(k) { return hash(k).size },
    async incr(k) { const n = ((kv.get(k) as number | undefined) ?? 0) + 1; kv.set(k, n); return n },
    async zadd(k, e) { kv.set(k, [...zset(k), e].sort((a, b) => a.score - b.score)) },
    async zcard(k) { return zset(k).length },
    async zrange(k, min, _max, o) {
      const lo = Number(min.replace('(', ''))
      return zset(k).filter((e) => (min.startsWith('(') ? e.score > lo : e.score >= lo)).slice(o.offset, o.offset + o.count).flatMap((e) => [e.member, e.score])
    },
    async expire(k, s) { if (kv.has(k)) ttl.set(k, s) },
  }
  return { client, kv, ttl }
}

const H = 'hash-sam'
const plant = (memberId: string, sessionId: string) => ({ memberId, sessionId, minutes: 25, species: 'bush' as const, hue: 90, at: 1 })

describe('redis TeamStore', () => {
  let n = 0
  const setup = () => { const f = fakeRedis(); return { ...f, store: createRedisStore(f.client, () => `m${++n}`) } }

  it('creates unique teams with a 90-day expiry and joins members', async () => {
    const { store, ttl } = setup()
    expect(await store.createTeam('abc234defg', 1)).toBe(true)
    expect(await store.createTeam('abc234defg', 2)).toBe(false)
    expect(ttl.get('t:abc234defg:meta')).toBe(TEAM_TTL_SECONDS)
    const sam = await store.join('abc234defg', 'Sam', 3, H)
    expect(sam).toEqual({ id: expect.any(String), displayName: 'Sam', joinedAt: 3 })
    expect(await store.join('zzzzzzzzzz', 'Sam', 3, H)).toBeNull()
    expect((await store.plantsSince('abc234defg', 0))?.members).toEqual([sam])
    expect(await store.plantsSince('zzzzzzzzzz', 0)).toBeNull()
  })

  it('never exposes the secret hash and caps members', async () => {
    const { store } = setup()
    await store.createTeam('abc234defg', 1)
    for (let i = 0; i < MAX_MEMBERS; i++) expect(await store.join('abc234defg', `p${i}`, 1, H)).not.toBeNull()
    expect(await store.join('abc234defg', 'late', 1, H)).toBeNull()
    expect(JSON.stringify(await store.plantsSince('abc234defg', 0))).not.toContain(H)
  })

  it('checks team, membership and secret, and adds plants idempotently by session id', async () => {
    const { store } = setup()
    await store.createTeam('abc234defg', 1)
    const sam = (await store.join('abc234defg', 'Sam', 1, H))!
    expect(await store.addPlant('zzzzzzzzzz', plant(sam.id, 's1'), H)).toBe('not-found')
    expect(await store.addPlant('abc234defg', plant('ghost', 's1'), H)).toBe('not-member')
    expect(await store.addPlant('abc234defg', plant(sam.id, 's1'), 'wrong')).toBe('bad-secret')
    expect(await store.addPlant('abc234defg', plant(sam.id, 's1'), H)).toBe('ok')
    expect(await store.addPlant('abc234defg', plant(sam.id, 's1'), H)).toBe('duplicate')
    const snap = (await store.plantsSince('abc234defg', 0))!
    expect(snap.plants).toEqual([{ ...plant(sam.id, 's1'), displayName: 'Sam' }])
  })

  it('pages plants by an increasing cursor', async () => {
    const { store } = setup()
    await store.createTeam('abc234defg', 1)
    const sam = (await store.join('abc234defg', 'Sam', 1, H))!
    for (let i = 0; i < PAGE_SIZE + 5; i++) await store.addPlant('abc234defg', plant(sam.id, `s${i}`), H)
    const first = (await store.plantsSince('abc234defg', 0))!
    expect(first.plants).toHaveLength(PAGE_SIZE)
    expect(first.more).toBe(true)
    const rest = (await store.plantsSince('abc234defg', first.cursor))!
    expect(rest.plants.map((p) => p.sessionId)).toEqual(['s200', 's201', 's202', 's203', 's204'])
    expect(rest.more).toBe(false)
    expect((await store.plantsSince('abc234defg', rest.cursor))!.plants).toEqual([])
  })

  it('turns redis failures into StoreUnavailableError without leaking the cause', async () => {
    const { client } = fakeRedis()
    const store = createRedisStore({ ...client, exists: () => Promise.reject(new Error('token=secret-value')) })
    const err = await store.createTeam('abc234defg', 1).then(() => store.plantsSince('abc234defg', 0)).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(StoreUnavailableError)
    expect((err as Error).message).not.toContain('secret-value')
  })
})
