import { ContactShadows } from '@react-three/drei'

/** Warm greens tuned to the pond-green ground (oklch 0.4 0.075 170), chunky low-poly, with a grounding base and shadow. */
export const TERRAIN = { grass: '#74b04f', rock: '#a8927a', beach: '#e6d3a3', water: '#3f8fa6', waterY: -0.7 } as const

export function IslandTerrain() {
  return (
    <group>
      <mesh position={[0, -1.5, 0]} castShadow><cylinderGeometry args={[3.75, 2, 2.6, 14, 3]} /><meshStandardMaterial color={TERRAIN.rock} flatShading roughness={0.92} /></mesh>
      <mesh position={[0, -0.62, 0]}><cylinderGeometry args={[4.55, 4.7, 0.3, 20]} /><meshStandardMaterial color={TERRAIN.beach} flatShading roughness={0.92} /></mesh>
      <mesh receiveShadow><cylinderGeometry args={[4, 3.7, 0.5, 18]} /><meshStandardMaterial color={TERRAIN.grass} flatShading roughness={0.92} /></mesh>
      <mesh position={[0, TERRAIN.waterY, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[70, 70, 12, 12]} /><meshStandardMaterial color={TERRAIN.water} flatShading roughness={0.55} /></mesh>
      <ContactShadows position={[0, TERRAIN.waterY + 0.01, 0]} scale={14} blur={2.4} opacity={0.35} far={3} />
    </group>
  )
}
