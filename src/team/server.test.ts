import { describe, expect, it } from 'vitest'
import { createRedisStore, type RedisLike } from './redisStore'
import { createStore } from '../../api/_lib/store'
import { MAX_BODY_BYTES } from './contracts'
import { createMemoryStore } from './memoryStore'
import { addPlant, codeFromUrl, createTeam, joinTeam, listPlants, newTeamCode } from './server'
import { isTeamCode } from './validate'

const NOW = Date.UTC(2026, 10, 30, 12)
const base = 'https://bloom.test/api/team'
const post = (url: string, body: unknown) => new Request(url, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) })

async function setup() {
  const store = createMemoryStore()
  const { code } = await (await createTeam(store, NOW)).json()
  const joined = await (await joinTeam(post(`${base}/${code}/join`, { displayName: 'Sam' }), store, NOW)).json()
  return { store, code: code as string, memberId: joined.memberId as string, secret: joined.secret as string }
}

describe('team API handlers', () => {
  it('generates valid unbiased codes', () => {
    for (let i = 0; i < 50; i++) expect(isTeamCode(newTeamCode())).toBe(true)
    expect(newTeamCode((b) => b.fill(255).fill(3, 8))).toBe('5555555555') // 255 rejected as biased
    expect(codeFromUrl(`${base}/abc234defg/plants?since=1`)).toBe('abc234defg')
    expect(codeFromUrl(`${base}/ABC/join`)).toBeNull()
  })

  it('creates, joins, posts and lists without leaking unshared task names', async () => {
    const { store, code, memberId, secret } = await setup()
    expect(isTeamCode(code)).toBe(true)
    const body = { memberId, secret, sessionId: 's1', minutes: 50, species: 'tree', hue: 40, at: NOW, task: 'private' }
    const res = await addPlant(post(`${base}/${code}/plants`, body), store, NOW)
    expect(res.status).toBe(201)
    expect((await addPlant(post(`${base}/${code}/plants`, body), store, NOW)).status).toBe(200)
    const list = await listPlants(new Request(`${base}/${code}/plants?since=0`), store)
    expect(list.headers.get('cache-control')).toBe('no-store')
    const snap = await list.json()
    expect(snap.plants).toEqual([{ memberId, displayName: 'Sam', sessionId: 's1', minutes: 50, species: 'tree', hue: 40, at: NOW }])
    expect(JSON.stringify(snap)).not.toContain('private')
    expect(snap).toMatchObject({ cursor: 1, more: false, members: [{ id: memberId, displayName: 'Sam' }] })
  })

  it('keeps shared task names', async () => {
    const { store, code, memberId, secret } = await setup()
    const body = { memberId, secret, sessionId: 's1', minutes: 15, species: 'flower', hue: 1, at: NOW, shareTask: true, task: 'Read' }
    await addPlant(post(`${base}/${code}/plants`, body), store, NOW)
    expect((await (await listPlants(new Request(`${base}/${code}/plants`), store)).json()).plants[0].task).toBe('Read')
  })

  it('rejects bad input with clear statuses', async () => {
    const { store, code, memberId, secret } = await setup()
    const ok = { memberId, secret, sessionId: 's1', minutes: 15, species: 'flower', hue: 1, at: NOW }
    const status = async (r: Promise<Response>) => (await r).status
    expect(await status(joinTeam(post(`${base}/BAD/join`, { displayName: 'x' }), store))).toBe(400)
    expect(await status(joinTeam(post(`${base}/zzzzzzzzzz/join`, { displayName: 'x' }), store))).toBe(404)
    expect(await status(joinTeam(post(`${base}/${code}/join`, '{nope'), store))).toBe(400)
    expect(await status(joinTeam(post(`${base}/${code}/join`, { displayName: 'x'.repeat(MAX_BODY_BYTES) }), store))).toBe(413)
    expect(await status(addPlant(post(`${base}/${code}/plants`, JSON.stringify(ok).replace('"minutes":15', '"minutes":1e999')), store, NOW))).toBe(400)
    expect(await status(addPlant(post(`${base}/${code}/plants`, { ...ok, memberId: 'stranger' }), store, NOW))).toBe(403)
    expect(await status(listPlants(new Request(`${base}/${code}/plants?since=-1`), store))).toBe(400)
    expect(await status(listPlants(new Request(`${base}/zzzzzzzzzz/plants`), store))).toBe(404)
  })

  it('only lets a member post with their own private secret', async () => {
    const { store, code, memberId, secret } = await setup()
    const joined2 = await (await joinTeam(post(`${base}/${code}/join`, { displayName: 'Alex' }), store, NOW)).json()
    expect(joined2.secret).not.toBe(secret)
    const plant = { memberId, secret, sessionId: 's1', minutes: 20, species: 'bush', hue: 5, at: NOW }
    const url = `${base}/${code}/plants`
    const status = async (b: unknown) => (await addPlant(post(url, b), store, NOW)).status
    expect(await status({ ...plant, secret: joined2.secret })).toBe(403) // teammate posting as Sam
    expect(await status({ ...plant, secret: 'A'.repeat(43) })).toBe(403)
    const { secret: _s, ...noSecret } = plant // eslint-disable-line @typescript-eslint/no-unused-vars
    expect(await status(noSecret)).toBe(400)
    expect(await status(plant)).toBe(201)
    const listed = await (await listPlants(new Request(url), store)).text()
    expect(listed).not.toContain(secret)
    expect(listed).not.toContain(joined2.secret)
    expect(listed).not.toMatch(/secret|hash/i)
  })

  it('maps store failures to 503/500', async () => {
    const down = createRedisStore({ set: () => Promise.reject(new Error('down')) } as unknown as RedisLike)
    expect((await createTeam(down)).status).toBe(503)
    const broken = { ...createMemoryStore(), plantsSince: () => Promise.reject(new Error('boom')) }
    expect((await listPlants(new Request(`${base}/abc234defg/plants`), broken)).status).toBe(500)
  })

  it('uses one in-memory store unless Upstash is configured (URL and token)', () => {
    expect(createStore({})).toBe(createStore({}))
    expect(createStore({ KV_REST_API_URL: 'https://example.test' })).toBe(createStore({}))
    expect(createStore({ KV_REST_API_URL: 'https://example.test', KV_REST_API_TOKEN: 't' })).not.toBe(createStore({}))
  })
})
