import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Object3D, type InstancedMesh } from 'three'
import type { Bounds, WorldPlant } from '../contracts'
import { planCreatures, poseAt, type Creature } from './paths'

const LOOK = { bee: ['#f6c945', 0.12, 0.1], butterfly: ['#e0913a', 0.3, 0.03], bird: ['#7f98a8', 0.35, 0.3] } as const
const dummy = new Object3D()

/** One shared box geometry per kind, instanced; poses are written in useFrame, no React state per frame. */
export function Creatures({ plants, bounds, reducedMotion }: { plants: WorldPlant[]; bounds: Bounds; reducedMotion: boolean }) {
  const list = useMemo(() => planCreatures(plants, bounds), [plants, bounds])
  const byKind = useMemo(() => {
    const g: Record<Creature['kind'], Creature[]> = { bee: [], butterfly: [], bird: [] }
    for (const c of list) g[c.kind].push(c)
    return g
  }, [list])
  const refs = useRef<Partial<Record<Creature['kind'], InstancedMesh | null>>>({})
  const write = (t: number) => {
    for (const kind of Object.keys(LOOK) as Creature['kind'][]) {
      const m = refs.current[kind]
      if (!m) continue
      byKind[kind].forEach((c, i) => {
        const p = poseAt(c, t, reducedMotion)
        dummy.position.set(p.x, p.y, p.z)
        dummy.rotation.set(0, p.yaw, kind === 'butterfly' ? Math.sin(t * 14 + c.phase) * 0.4 * (reducedMotion ? 0 : 1) : 0)
        dummy.updateMatrix()
        m.setMatrixAt(i, dummy.matrix)
      })
      m.instanceMatrix.needsUpdate = true
    }
  }
  useLayoutEffect(() => write(0), [byKind, reducedMotion])
  useFrame(({ clock }) => { if (!reducedMotion) write(clock.elapsedTime) })
  return (
    <group>
      {(Object.keys(LOOK) as Creature['kind'][]).map((kind) => {
        const n = byKind[kind].length
        const [color, w, d] = LOOK[kind]
        return n === 0 ? null : (
          <instancedMesh key={`${kind}${n}`} ref={(m) => { refs.current[kind] = m }} args={[undefined, undefined, n]} frustumCulled={false}>
            <boxGeometry args={[w, w * 0.6, d + 0.15]} />
            <meshStandardMaterial color={color} flatShading />
          </instancedMesh>
        )
      })}
    </group>
  )
}
