/** Shared team island: wire types, limits and the storage seam (docs/design/BRIEF-wave3.md). */
import type { Species } from '../wave2/contracts'

export const TEAM_CODE_ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz' // no 0/1/i/l/o lookalikes
export const TEAM_CODE_LENGTH = 10 // ~49 bits of entropy
export const DISPLAY_NAME_MAX = 24
export const MAX_BODY_BYTES = 2048
export const MAX_MEMBERS = 50
export const MAX_PLANTS = 10_000 // per team
export const PAGE_SIZE = 200 // plants per poll response
export const MAX_MINUTES = 240
export const SPECIES: readonly Species[] = ['flower', 'bush', 'tree']

export interface Member { id: string; displayName: string; joinedAt: number }
/** All that leaves a device per finished session. `task` exists only when the member shares task names. */
export interface SharedPlant {
  memberId: string; displayName: string; sessionId: string; minutes: number; species: Species; hue: number; at: number; task?: string }
/** POST /api/team/:code/plants body; displayName comes from the member record, never the client. */
export interface PlantInput {
  memberId: string; secret: string; sessionId: string; minutes: number; species: Species; hue: number; at: number; shareTask?: boolean; task?: string }
export interface Team { code: string; createdAt: number; members: Member[] }
/** `cursor` is opaque to clients: pass it back as `since`. `more` means another page is ready now. */
export interface TeamSnapshot { members: Member[]; plants: SharedPlant[]; cursor: number; more: boolean }

export type AddPlantResult = 'ok' | 'duplicate' | 'not-found' | 'not-member' | 'bad-secret' | 'full'
export interface TeamStore {
  /** false when the code is taken. */
  createTeam(code: string, now: number): Promise<boolean>
  /** null when the team is missing or full. `secretHash` is the SHA-256 hex of the member's private secret; the raw secret is never stored. */
  join(code: string, displayName: string, now: number, secretHash: string): Promise<Member | null>
  /** `secretHash` must match the one stored at join, otherwise 'bad-secret'. */
  addPlant(code: string, plant: Omit<SharedPlant, 'displayName'>, secretHash: string): Promise<AddPlantResult>
  /** Plants appended after `cursor` (0 = from the start); null when the team is missing. */
  plantsSince(code: string, cursor: number): Promise<TeamSnapshot | null>
}
