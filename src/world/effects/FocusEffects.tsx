import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Object3D, type InstancedMesh } from 'three'
import type { WorldModel } from '../contracts'
import { GROW_MS } from '../../garden3d/motion'
import { BURST_MS, burstAlive, makeBurst, particlePos } from './particles'
import { createTransitionTracker, type FxEvent } from './transitions'

interface Live extends FxEvent { born: number }
const dummy = new Object3D()

/** Particle burst on bloom. Reduced motion renders nothing ongoing; the host fades the plant via effectPose. */
export function FocusEffects({ model, selectedId, reduced, onEvent }: {
  model: Pick<WorldModel, 'plants' | 'active'>; selectedId: string | null; reduced: boolean; onEvent?: (e: FxEvent, bornMs: number) => void }) {
  const tracker = useMemo(createTransitionTracker, [])
  const live = useRef<Live[]>([])
  const mesh = useRef<InstancedMesh>(null)
  useEffect(() => {
    const now = performance.now()
    for (const e of tracker.update(model, selectedId)) {
      onEvent?.(e, now)
      if (e.type === 'bloom' && !reduced) live.current.push({ ...e, born: now })
    }
  }, [model, selectedId, reduced, tracker, onEvent])
  useFrame(() => {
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
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, 64]} frustumCulled={false}>
      <icosahedronGeometry args={[1, 0]} />
      <meshBasicMaterial color="#ffd23f" />
    </instancedMesh>
  )
}
