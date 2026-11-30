import { createMemoryStore } from '../../src/team/memoryStore.js'
import { Redis } from '@upstash/redis'
import { createRedisStore, type RedisLike } from '../../src/team/redisStore.js'
import type { TeamStore } from '../../src/team/contracts.js'

type Env = Record<string, string | undefined>
let memory: TeamStore | null = null
let redis: TeamStore | null = null

/** Upstash Redis when KV_REST_API_URL and KV_REST_API_TOKEN are set, else an in-memory store (one per warm instance). */
export function createStore(env: Env = globalThis.process?.env ?? {}): TeamStore {
  if (env.KV_REST_API_URL && env.KV_REST_API_TOKEN) {
    redis ??= createRedisStore(new Redis({ url: env.KV_REST_API_URL, token: env.KV_REST_API_TOKEN }) as unknown as RedisLike)
    return redis
  }
  memory ??= createMemoryStore()
  return memory
}
