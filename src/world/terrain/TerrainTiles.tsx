import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { Color, Object3D, type InstancedMesh } from 'three'
import type { WorldModel } from '../contracts'
import { RISE_MS, TILE_COLORS, risingKeys, tileLook, tilesOf } from './tiles'

const dummy = new Object3D(), grass = new Color(TILE_COLORS.grass), water = new Color(TILE_COLORS.water), tmp = new Color()

/** One InstancedMesh for all tiles (a single draw call). Tiles keep their instance slot by key, so history never remounts. */
export function TerrainTiles({ model, hydrated, reduced }: { model: Pick<WorldModel, 'districts' | 'bounds'>; hydrated: boolean; reduced: boolean }) {
  const tiles = useMemo(() => tilesOf(model), [model])
  const ref = useRef<InstancedMesh>(null)
  const known = useRef(new Set<string>()), born = useRef(new Map<string, number>())
  useEffect(() => {
    const now = performance.now()
    for (const k of risingKeys(known.current, tiles, hydrated)) born.current.set(k, now)
    tiles.forEach((t) => known.current.add(t.key))
  }, [tiles, hydrated])
  const place = (now: number) => {
    const m = ref.current; if (!m) return
    tiles.forEach((t, i) => {
      const b = born.current.get(t.key), k = b === undefined ? 1 : (now - b) / RISE_MS
      if (k >= 1) born.current.delete(t.key)
      const { y, mix } = tileLook(k, reduced)
      dummy.position.set(t.x + 0.5, y - 0.25, t.z + 0.5); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix)
      m.setColorAt(i, tmp.copy(water).lerp(grass, mix))
    })
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true
  }
  useLayoutEffect(() => place(performance.now()), [tiles, reduced])
  useFrame(() => { if (born.current.size) place(performance.now()) })
  return (
    <group>
      <instancedMesh key={tiles.length} ref={ref} args={[undefined, undefined, tiles.length]} receiveShadow name="tiles">
        <boxGeometry args={[0.96, 0.5, 0.96]} /><meshStandardMaterial flatShading roughness={0.92} />
      </instancedMesh>
      {model.districts.map((d) => (
        <group key={d.week} position={[d.sign.x, 0, d.sign.z]} name={`sign-${d.week}`}>
          <mesh position={[0, 0.5, 0]} castShadow><boxGeometry args={[0.12, 1, 0.12]} /><meshStandardMaterial color={TILE_COLORS.wood} flatShading /></mesh>
          <mesh position={[0, 0.95, 0]} castShadow><boxGeometry args={[1.5, 0.5, 0.1]} /><meshStandardMaterial color={TILE_COLORS.plank} flatShading /></mesh>
          <Html position={[0, 0.95, 0.08]} center transform sprite occlude={false} className="week-sign">{d.label}</Html>
        </group>
      ))}
    </group>
  )
}
