import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { CanvasTexture, Color, Object3D, SRGBColorSpace, type InstancedMesh } from 'three'
import type { WorldModel } from '../contracts'
import { RISE_MS, TILE_COLORS, risingKeys, signText, tileLook, tilesOf } from './tiles'

const dummy = new Object3D(), grass = new Color(TILE_COLORS.grass), water = new Color(TILE_COLORS.water), tmp = new Color()

/** The week label painted onto the sign plank. A real texture, not a drei <Html> portal: Html unmounts its own React
 *  root inside R3F's commit, which threw `removeChild ... not a child of this node` whenever a district left the world. */
function SignLabel({ label }: { label: string }) {
  const tex = useMemo(() => {
    const c = document.createElement('canvas'), ctx = c.getContext('2d')
    if (!ctx) return null // no 2D canvas (tests): the sign stays blank
    c.width = 384; c.height = 128
    const t = signText(label); ctx.fillStyle = TILE_COLORS.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.font = `${t.size}px "Lilita One", Rubik, system-ui, sans-serif`; ctx.fillText(label, 192, 66, 360)
    const x = new CanvasTexture(c); x.colorSpace = SRGBColorSpace; x.anisotropy = 4; return x
  }, [label])
  useEffect(() => () => tex?.dispose(), [tex])
  if (!tex) return null
  return <mesh position={[0, 0.95, 0.051]} name="week-sign"><planeGeometry args={[1.44, 0.48]} /><meshBasicMaterial map={tex} transparent toneMapped={false} /></mesh>
}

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
          <SignLabel label={d.label} />
        </group>
      ))}
    </group>
  )
}
