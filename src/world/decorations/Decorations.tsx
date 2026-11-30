import { lightFor } from '../../garden3d/lighting'
import type { Decoration } from '../contracts'
import { POND_RADIUS } from './place'

/**
 * Original art: every shape is a primitive (cylinder/box/sphere) authored here with flat shading; no imported
 * meshes, textures or third-party models. Colours follow the DESIGN.md garden palette.
 */
export const DECO_COLORS = { stone: '#c9bfae', wood: '#b88a5a', post: '#8d6a44', lamp: '#ffd36b', water: '#4fa3c0', bank: '#e6d3a3' } as const

/** Lanterns glow via emissive material only (no per-lantern point lights: they scale with districts and force shader recompiles). Glow at dusk and night (local `hour`), and only faintly by day. */
export const lanternGlow = (hour: number) => ({ dawn: 0.4, day: 0.05, dusk: 1.2, night: 2.2 })[lightFor(hour).name as 'dawn' | 'day' | 'dusk' | 'night']

const flat = (color: string, extra: object = {}) => <meshStandardMaterial color={color} flatShading roughness={0.9} {...extra} />

function One({ d, glow }: { d: Decoration; glow: number }) {
  const at: [number, number, number] = [d.x, 0.25, d.z]
  if (d.kind === 'path') return <mesh position={[d.x, 0.27, d.z]} rotation={[0, d.rotation, 0]} receiveShadow><cylinderGeometry args={[0.32, 0.36, 0.06, 7]} />{flat(DECO_COLORS.stone)}</mesh>
  if (d.kind === 'fence') return (
    <group position={at} rotation={[0, d.rotation, 0]}>
      {[-0.4, 0, 0.4].map((x) => <mesh key={x} position={[x, 0.12, 0]} castShadow><boxGeometry args={[0.14, 0.4, 0.1]} />{flat(DECO_COLORS.wood)}</mesh>)}
      <mesh position={[0, 0.2, 0]}><boxGeometry args={[1, 0.08, 0.06]} />{flat(DECO_COLORS.post)}</mesh>
    </group>
  )
  if (d.kind === 'lantern') return (
    <group position={at}>
      <mesh position={[0, 0.3, 0]} castShadow><cylinderGeometry args={[0.05, 0.07, 0.6, 6]} />{flat(DECO_COLORS.post)}</mesh>
      <mesh position={[0, 0.7, 0]}><sphereGeometry args={[0.16, 8, 6]} />{flat(DECO_COLORS.lamp, { emissive: DECO_COLORS.lamp, emissiveIntensity: glow })}</mesh>
    </group>
  )
  return (
    <group position={[d.x, 0.26, d.z]}>
      <mesh><cylinderGeometry args={[POND_RADIUS + 0.2, POND_RADIUS + 0.3, 0.08, 12]} />{flat(DECO_COLORS.bank)}</mesh>
      <mesh position={[0, 0.05, 0]}><cylinderGeometry args={[POND_RADIUS, POND_RADIUS, 0.06, 12]} />{flat(DECO_COLORS.water, { roughness: 0.4 })}</mesh>
    </group>
  )
}

export function Decorations({ decorations, hour }: { decorations: Decoration[]; hour: number }) {
  const glow = lanternGlow(hour)
  return <group name="decorations">{decorations.map((d) => <One key={d.id} d={d} glow={glow} />)}</group>
}
