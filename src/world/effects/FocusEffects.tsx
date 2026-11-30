import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Object3D, type InstancedMesh, type Mesh, type MeshBasicMaterial } from 'three'
import type { WorldModel } from '../contracts'
import { GROW_MS } from '../../garden3d/motion'
import { BURST_MS, burstAlive, haloLook, makeBurst, particlePos } from './particles'
import { createTransitionTracker, type FxEvent } from './transitions'

interface Live extends FxEvent { born: number }
const dummy = new Object3D()

/** Particle burst on bloom, then a golden halo on the new plant's tile so it is easy to spot on the island. Reduced motion renders nothing ongoing; the host fades the plant via effectPose. */
export function FocusEffects({ model, selectedId, reduced, onEvent }: {
  model: Pick<WorldModel, 'plants' | 'active'>; selectedId: string | null; reduced: boolean; onEvent?: (e: FxEvent, bornMs: number) => void }) {
  const tracker = useMemo(createTransitionTracker, [])
  const live = useRef<Live[]>([])
  const mesh = useRef<InstancedMesh>(null), halo = useRef<Mesh>(null), newest = useRef<Live | null>(null)
  useEffect(() => {
    const now = performance.now()
    for (const e of tracker.update(model, selectedId)) {
      onEvent?.(e, now)
      if (e.type === 'bloom' && !reduced) live.current.push({ ...e, born: now })
      if (e.type === 'bloom') newest.current = { ...e, born: now }
    }
  }, [model, selectedId, reduced, tracker, onEvent])
  useFrame(() => {
    const h = halo.current, n0 = newest.current, look = n0 && haloLook(performance.now() - n0.born, reduced)
    if (h) {
      h.visible = !!look
      if (n0 && look) { h.position.set(n0.x, 0.03, n0.z); h.scale.setScalar(look.scale); (h.material as MeshBasicMaterial).opacity = look.opacity }
    }
    const m = mesh.current
    if (!m) return
    const now = performance.now()
    live.current = live.current.filter((e) => now - e.born < Math.max(BURST_MS, GROW_MS))
    let n = 0
    for (const e of live.current) {
      const age = now - e.born
      if (!burstAlive(age)) continue
      for (const p of makeBurst(e.id)) {
        if (n >= m.count) break
        const [x, y, z] = particlePos(p, age)
        dummy.position.set(e.x + x, 0.5 + y, e.z + z)
        dummy.scale.setScalar(0.08 * (1 - age / BURST_MS))
        dummy.updateMatrix()
        m.setMatrixAt(n++, dummy.matrix)
      }
    }
    dummy.scale.setScalar(0)
    dummy.updateMatrix()
    for (let i = n; i < m.count; i++) m.setMatrixAt(i, dummy.matrix)
    m.instanceMatrix.needsUpdate = true
  })
  return (<>
    <mesh ref={halo} visible={false} rotation-x={-Math.PI / 2} name="new-plant-halo">
      <ringGeometry args={[0.5, 0.72, 40]} />
      <meshBasicMaterial color="#ffd23f" transparent depthWrite={false} />
    </mesh>
    <instancedMesh ref={mesh} args={[undefined, undefined, 64]} frustumCulled={false}>
      <icosahedronGeometry args={[1, 0]} />
      <meshBasicMaterial color="#ffd23f" />
    </instancedMesh>
  </>)
}
