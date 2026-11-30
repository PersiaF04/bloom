import { MAX_MEMBERS, MAX_PLANTS, PAGE_SIZE } from './contracts.js'
import type { Member, SharedPlant, Team, TeamStore } from './contracts.js'

interface Entry { team: Team; plants: SharedPlant[]; secrets: Map<string, string> }

/** Equal-length hex compare without early exit. */
function sameHash(a: string, b: string): boolean {
  let diff = a.length ^ b.length
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0)
  return diff === 0
}

/** Process-local store for dev and tests; a serverless instance loses it on cold start. */
export function createMemoryStore(newId: () => string = () => crypto.randomUUID()): TeamStore {
  const teams = new Map<string, Entry>()
  return {
    async createTeam(code, now) {
      if (teams.has(code)) return false
      teams.set(code, { team: { code, createdAt: now, members: [] }, plants: [], secrets: new Map() })
      return true
    },
    async join(code, displayName, now, secretHash) {
      const entry = teams.get(code)
      if (!entry || entry.team.members.length >= MAX_MEMBERS) return null
      const member: Member = { id: newId(), displayName, joinedAt: now }
      entry.team.members.push(member)
      entry.secrets.set(member.id, secretHash)
      return { ...member }
    },
    async addPlant(code, plant, secretHash) {
      const entry = teams.get(code)
      if (!entry) return 'not-found'
      const member = entry.team.members.find((m) => m.id === plant.memberId)
      if (!member) return 'not-member'
      if (!sameHash(entry.secrets.get(member.id) ?? '', secretHash)) return 'bad-secret'
      if (entry.plants.some((p) => p.memberId === plant.memberId && p.sessionId === plant.sessionId)) return 'duplicate'
      if (entry.plants.length >= MAX_PLANTS) return 'full'
      entry.plants.push({ ...plant, displayName: member.displayName })
      return 'ok'
    },
    async plantsSince(code, cursor) {
      const entry = teams.get(code)
      if (!entry) return null
      const from = Math.min(cursor, entry.plants.length)
      const plants = entry.plants.slice(from, from + PAGE_SIZE).map((p) => ({ ...p }))
      const next = from + plants.length
      return { members: entry.team.members.map((m) => ({ ...m })), plants, cursor: next, more: next < entry.plants.length }
    },
  }
}
