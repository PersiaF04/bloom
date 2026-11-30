/** Additive wave-3 interfaces. Session (../contracts) and wave-2 types stay frozen: everything here is new. */
import type { Session } from '../contracts'
import type { AbandonedAttempt, Plant3DSpec } from '../wave2/contracts'

/** New Bloom-owned localStorage keys; backup also covers bloom:sessions, bloom:abandoned and bloom:garden-mode. */
export const TASK_NAMES_KEY = 'bloom:task-names' // TaskNames sidecar; Session never gains a name field
export const PREFERENCES_KEY = 'bloom:preferences'
export const TOUR_KEY = 'bloom:tour-dismissed' // '1' once dismissed
export const TASK_NAME_MAX = 80 // plain text, trimmed and cut
export const RING_EVERY = 12 // completed plants per unlocked ring; a new week also unlocks one
export const BACKUP_VERSION = 1
export type TaskNames = Record<string, string> // session/attempt id -> task name; missing ids get a fallback
export type WeekKey = string // local-calendar Monday, 'YYYY-MM-DD'
export interface Bounds { minX: number; maxX: number; minZ: number; maxZ: number } // world XZ units, tile = 1, y up
export interface Slot { id: string; x: number; z: number; rotation: number; week: WeekKey }
export interface District { week: WeekKey; label: string; bounds: Bounds; sign: { x: number; z: number }; plants: number }
export interface LayoutItem { id: string; at: number; kind: 'session' | 'attempt' }
/** Pure; slots already in `prev` never move. liveSlot is reserved for the running session. */
export interface WorldLayout { slots: Slot[]; districts: District[]; bounds: Bounds; rings: number; liveSlot: Slot; home: CameraTarget }
export type GrowthStage = 'seed' | 'seedling' | 'young' | 'mature' | 'wilted'
export interface Growth { stage: GrowthStage; scale: number; progress: number } // progress 0..1; scale multiplies the mesh
export type PlantKind = 'session' | 'attempt' | 'live' | 'sample'
export interface WorldPlant { id: string; kind: PlantKind; spec: Plant3DSpec; slot: Slot; growth: Growth; at: number; minutes: number; task: string }
/** Running/paused session on liveSlot; progress = elapsed / timer phase duration (not minutes, so debug works). */
export interface ActiveFocus { id: string; status: 'running' | 'paused'; startedAt: number; durationMs: number; progress: number; slot: Slot; task: string }

export type DecorationKind = 'path' | 'fence' | 'lantern' | 'pond'
export interface Decoration { id: string; kind: DecorationKind; x: number; z: number; rotation: number }
export interface Unlock { level: number; kind: DecorationKind | 'species'; label: string }
/** From earned sessions only: samples and attempts never count. */
export interface Progression {
  minutes: number; xp: number; level: number; xpIntoLevel: number; xpForNext: number; streak: number; unlocked: Unlock[]; next: Unlock | null }
export interface LevelUp { from: number; to: number; unlocked: Unlock[] }
export interface WorldModel {
  plants: WorldPlant[]; districts: District[]; decorations: Decoration[]; bounds: Bounds; home: CameraTarget
  active: ActiveFocus | null; progression: Progression; sample: boolean; summary: string; now: number }

/** Sound off until opted in; motion follows the OS. Reduced motion keeps calm 3D instead of forcing 2D. */
export interface Preferences { sound: boolean; motion: 'system' | 'reduced' | 'full' }
export const DEFAULT_PREFERENCES: Preferences = { sound: false, motion: 'system' }
export type SelectSource = 'world' | 'list' | 'keyboard'
export interface Selection { selectedId: string | null; source: SelectSource | null; select: (id: string | null, source?: SelectSource) => void }
/** Time-lapse clock from before the first plant to now; plants with at > clock are hidden. */
export interface ReplayState { active: boolean; playing: boolean; clock: number; start: number; end: number }
export interface ReplayControls { play(): void; pause(): void; seek(clock: number): void; exit(): void }

export interface CameraTarget { x: number; z: number; zoom: number }
export interface CameraApi { home(): void; focus(x: number, z: number, zoom?: number): void; target(): CameraTarget }
/** capturePng renders from the home view and restores the camera; canvas() feeds MediaRecorder. */
export interface CaptureApi { capturePng(): Promise<Blob>; canvas(): HTMLCanvasElement | null; renderFrame(clock?: number): void }
export type WorldHandle = CameraApi & CaptureApi
export interface BackupFile {
  version: typeof BACKUP_VERSION; exportedAt: number; sessions: Session[]; attempts: AbandonedAttempt[]; taskNames: TaskNames; preferences: Preferences }
