import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Object3D, type InstancedMesh } from 'three'
import type { Bounds, CameraTarget, Decoration, WorldPlant } from '../contracts'
import { CRITTERS, habitat, pose, spawn, step, type Agent, type Kind } from './brain'
import { creatureGeometry } from './models'

const KINDS: Kind[] = ['bee', 'butterfly', 'bird', ...CRITTERS]
const dummy = new Object3D()
interface Props { plants: WorldPlant[]; decorations?: Decoration[]; bounds: Bounds; reducedMotion: boolean; target?: () => CameraTarget | null }

/** Wildlife driven by the pure brain: one instanced mesh per kind, poses written in useFrame, no React state per frame. */
export function Creatures({ plants, decorations = [], bounds, reducedMotion, target }: Props) {
  const h = useMemo(() => habitat(plants, decorations, bounds), [plants, decorations, bounds])
  const agents = useRef<Agent[]>([])
  const byKind = useMemo(() => {
    agents.current = spawn(h, plants.length)
    return KINDS.map((k) => agents.current.flatMap((a, i) => (a.kind === k ? [i] : [])))
  }, [h, plants.length])
  const meshes = useRef<(InstancedMesh | null)[]>([])
  const taps = useRef(new Set<number>())
  const write = () => KINDS.forEach((_, k) => {
    const m = meshes.current[k]
    if (!m) return
    byKind[k].forEach((ai, i) => {
      const a = agents.current[ai], p = pose(a)
      dummy.position.set(p.x, p.y, p.z)
      dummy.rotation.set(a.mode === 'move' && a.kind === 'bird' ? -0.2 : 0, p.yaw, 0)
      const s = a.mode === 'away' ? 0 : 1
      dummy.scale.set(s * (1 - 0.6 * Math.abs(p.flap) * (a.kind === 'butterfly' ? 1 : 0.4)), s, s)
      dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix)
    })
    m.instanceMatrix.needsUpdate = true
  })
  useLayoutEffect(write, [byKind])
  useFrame((_, delta) => {
    if (reducedMotion) return
    const t = target?.(), dt = Math.min(delta, 0.1)
    agents.current = agents.current.map((a, i) => step(a, h, dt, {
      near: !!t && Math.hypot(a.to.x - t.x, a.to.z - t.z) < 2.5, tapped: taps.current.has(i) }))
    taps.current.clear()
    write()
  })
  return (
    <group>
      {KINDS.map((kind, k) => byKind[k].length === 0 ? null : (
        <instancedMesh key={`${kind}${byKind[k].length}`} ref={(m) => { meshes.current[k] = m }} args={[creatureGeometry(kind), undefined, byKind[k].length]}
          frustumCulled={false} castShadow
          onPointerDown={CRITTERS.includes(kind) ? (e) => { if (e.instanceId == null) return; e.stopPropagation(); taps.current.add(byKind[k][e.instanceId]) } : undefined}>
          <meshStandardMaterial vertexColors flatShading roughness={0.8} />
        </instancedMesh>
      ))}
    </group>
  )
}
