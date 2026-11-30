import { createContext, useContext, type ReactNode, type RefObject } from 'react'
import type { Preferences, ReplayControls, ReplayState, Selection, WorldHandle, WorldModel } from './contracts'

/** Shared world state, provided once by WorldScreen (from useWorldSession) to canvas, HUD, log and panels. */
export interface WorldContextValue {
  model: WorldModel; selection: Selection; preferences: Preferences; replay: ReplayState & ReplayControls
  handle: RefObject<WorldHandle | null> // set by WorldCanvas after its first frame; null in 2D fallback
  refresh(): void // reload stored data after import/reset
}
const WorldContext = createContext<WorldContextValue | null>(null)
export const WorldProvider = ({ value, children }: { value: WorldContextValue; children: ReactNode }) =>
  <WorldContext.Provider value={value}>{children}</WorldContext.Provider>
export function useWorld(): WorldContextValue {
  const v = useContext(WorldContext)
  if (!v) throw new Error('useWorld must be used inside <WorldProvider>')
  return v
}
