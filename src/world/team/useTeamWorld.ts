import { useMemo, useRef } from 'react'
import type { WorldModel } from '../contracts'
import { layoutTeam, type TeamLayout, type TeamMemberIn, type TeamPlantIn } from './layout'
import { teamWorldPlants } from './plants'

/** The team island as a WorldModel, so the world canvas draws it with the same terrain, plants, camera and effects as
 *  your own island. Your progression and clock carry over; decorations, the active session and the sample do not. */
export function teamWorldModel(base: WorldModel, layout: TeamLayout, plants: readonly TeamPlantIn[]): WorldModel {
  return {
    ...base, plants: teamWorldPlants(plants, layout.slots, base.now), districts: layout.districts, decorations: [],
    bounds: layout.bounds, home: layout.home, active: null, sample: false,
  }
}

/** Keeps the layout stable between polls (each member keeps their corner), and returns it with the model. */
export function useTeamWorld(base: WorldModel, members: readonly TeamMemberIn[], plants: readonly TeamPlantIn[]) {
  const prev = useRef<TeamLayout | undefined>(undefined)
  const layout = useMemo(() => (prev.current = layoutTeam([...members], [...plants], prev.current)), [members, plants])
  const model = useMemo(() => teamWorldModel(base, layout, plants), [base, layout, plants])
  return { model, layout }
}
