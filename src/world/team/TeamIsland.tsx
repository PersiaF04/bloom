import { useMemo, useRef } from 'react'
import type { PickFn } from '../../garden3d/InstancedPlants'
import { TILE_COLORS } from '../terrain/tiles'
import { TerrainTiles } from '../terrain/TerrainTiles'
import { WorldPlants } from '../plants'
import { layoutTeam, type TeamDistrict, type TeamLayout, type TeamMemberIn, type TeamPlantIn } from './layout'
import { teamWorldPlants } from './plants'

export interface TeamIslandProps { members: TeamMemberIn[]; plants: TeamPlantIn[]; now: number; reduced?: boolean; onPick?: PickFn }

/** A chunky flag on a pole on the district's banner tile, in the member's cloth colour. */
function Banner({ d }: { d: TeamDistrict }) {
  return (
    <group position={[d.bounds.minX + 0.5, 0, 0.5]} name={`banner-${d.memberId}`}>
      <mesh position={[0, 0.8, 0]} castShadow><cylinderGeometry args={[0.05, 0.06, 1.6, 6]} /><meshStandardMaterial color={TILE_COLORS.wood} flatShading /></mesh>
      <mesh position={[0.3, 1.3, 0]} castShadow><boxGeometry args={[0.55, 0.38, 0.05]} /><meshStandardMaterial color={d.banner} flatShading /></mesh>
    </group>
  )
}

/** Every member's banner, as an extra layer over the team world model (see useTeamWorld). */
export function TeamBanners({ districts }: { districts: readonly TeamDistrict[] }) {
  return <group name="team-banners">{districts.map((d) => <Banner key={d.memberId} d={d} />)}</group>
}

/** The team view's scene content (inside the world Canvas): one district per member with banner and name sign, and
 *  everyone's shared plants on the existing instanced renderer, so a new teammate plant drops and bounces in. */
export function TeamIsland({ members, plants, now, reduced = false, onPick }: TeamIslandProps) {
  const prev = useRef<TeamLayout | undefined>(undefined)
  const layout = useMemo(() => (prev.current = layoutTeam(members, plants, prev.current)), [members, plants])
  const world = useMemo(() => teamWorldPlants(plants, layout.slots, now), [plants, layout, now])
  return (
    <group name="team-island">
      <TerrainTiles model={layout} hydrated reduced={reduced} />
      <TeamBanners districts={layout.districts} />
      <WorldPlants plants={world} active={null} reduced={reduced} onPick={onPick} />
    </group>
  )
}
