/** Additive wave-2 interfaces. Session and PlantSpec in ../contracts stay unchanged. */
import type { PlantSpec, Session } from '../contracts'

export type Species = 'flower' | 'bush' | 'tree'
/** Species and look for the 3D garden, derived purely from a session (deterministic per id). */
export interface Plant3DSpec { sessionId: string; species: Species; spec: PlantSpec; hourOfDay: number }
/** Stable island slot for a session; never moves once assigned. */
export interface Placement { sessionId: string; x: number; z: number; rotation: number; pin: number }
export interface GardenSelection { selectedId: string | null; onSelect: (id: string | null) => void }

export interface IslandProps extends GardenSelection {
  plants: Plant3DSpec[]
  placements: Placement[]
  reducedMotion: boolean
  children?: import('react').ReactNode
  /** Called once the canvas is ready; the callback resolves a PNG of the current frame. */
  onCaptureReady?: (capture: CaptureFn) => void
}
export type CaptureFn = () => Promise<Blob>

export type GardenMode = '2d' | '3d'
export type FallbackReason = 'reduced-motion' | 'no-webgl' | 'low-end' | 'user'
export interface CapabilityDecision { mode: GardenMode; reason: FallbackReason | null }
export interface CapabilityInput {
  reducedMotion: boolean; webgl: boolean; hardwareConcurrency?: number; deviceMemory?: number; stored?: GardenMode | null
}

/** Abandoned attempts live under their own key and never join the Session list or stats. */
export const ABANDONED_KEY = 'bloom:abandoned'
export interface AbandonedAttempt { id: string; plannedMinutes: number; startedAt: number; abandonedAt: number; seed: number }

export type { PlantSpec, Session }
