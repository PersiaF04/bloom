import { createMemoryStore } from '../../src/team/memoryStore.js'
import { StoreUnavailableError } from '../../src/team/server.js'
import type { TeamStore } from '../../src/team/contracts.js'

type Env = Record<string, string | undefined>
let memory: TeamStore | null = null

/**
 * TODO(team-store): real adapter for Vercel Blob (BLOB_READ_WRITE_TOKEN) or Upstash Redis (UPSTASH_REDIS_REST_URL).
 * Not built until Persia approves provisioning; until then a configured env answers 503 instead of silently
 * keeping team data in per-instance memory.
 */
const pendingAdapter: TeamStore = {
  createTeam: () => Promise.reject(new StoreUnavailableError('team store adapter not implemented')),
  join: () => Promise.reject(new StoreUnavailableError('team store adapter not implemented')),
  addPlant: () => Promise.reject(new StoreUnavailableError('team store adapter not implemented')),
  plantsSince: () => Promise.reject(new StoreUnavailableError('team store adapter not implemented')),
}

/** In-memory store (one per warm instance) unless a durable store is configured. */
export function createStore(env: Env = globalThis.process?.env ?? {}): TeamStore {
  if (env.BLOB_READ_WRITE_TOKEN || env.UPSTASH_REDIS_REST_URL) return pendingAdapter
  memory ??= createMemoryStore()
  return memory
}
