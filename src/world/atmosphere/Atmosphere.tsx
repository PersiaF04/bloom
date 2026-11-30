import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { DoubleSide, InstancedMesh, Object3D, type Mesh, type PlaneGeometry } from 'three'
import type { Bounds } from '../contracts'
import { lightFor, sunPosition } from '../../garden3d/lighting'
import { useLocalHour } from './clock'
import { MAX_GRASS, SHADOW_MAP, WATER_MARGIN, WATER_SEGMENTS, cloudLayout, drift, grassLayout, sway, waveY } from './geometry'

const dummy = new Object3D()

/** Day-night light with soft shadows following the real local hour (or an override). */
export function Lights({ hour }: { hour?: number }) {
  const live = useLocalHour()
  const h = hour ?? live
  const rig = lightFor(h)
  return (
    <>
      <hemisphereLight args={[rig.sky, rig.ground, rig.hemiIntensity]} />
      <directionalLight color={rig.sun} intensity={rig.sunIntensity} position={sunPosition(h)} castShadow shadow-mapSize={[SHADOW_MAP, SHADOW_MAP]} shadow-radius={4} shadow-bias={-0.0004} />
    </>
  )
}

export function Water({ bounds, reduced }: { bounds: Bounds; reduced: boolean }) {
  const mesh = useRef<Mesh>(null)
  const size = Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ) + WATER_MARGIN
  useFrame(({ clock }) => {
    const g = mesh.current?.geometry as PlaneGeometry | undefined
    const pos = g?.attributes.position
    if (!pos) return
    const t = reduced ? 0 : clock.elapsedTime
    for (let i = 0; i < pos.count; i++) pos.setZ(i, waveY(pos.getX(i), pos.getY(i), t))
    pos.needsUpdate = true
  })
  return (
    <mesh ref={mesh} rotation-x={-Math.PI / 2} position={[(bounds.minX + bounds.maxX) / 2, -0.15, (bounds.minZ + bounds.maxZ) / 2]} receiveShadow>
      <planeGeometry args={[size, size, WATER_SEGMENTS, WATER_SEGMENTS]} />
      <meshStandardMaterial color="#4aa9b8" roughness={0.35} transparent opacity={0.88} side={DoubleSide} />
    </mesh>
  )
}

export function Clouds({ bounds, reduced }: { bounds: Bounds; reduced: boolean }) {
  const mesh = useRef<InstancedMesh>(null)
  const clouds = useMemo(() => cloudLayout(bounds), [bounds])
  const span = Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ) + WATER_MARGIN
  useFrame(({ clock }) => {
    const m = mesh.current
    if (!m) return
    clouds.forEach((c, i) => {
      dummy.position.set(drift(c, reduced ? 0 : clock.elapsedTime, span), c.y, c.z)
      dummy.scale.set(c.scale * 2, c.scale * 0.8, c.scale * 1.2)
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
    })
    m.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, clouds.length]}>
      <sphereGeometry args={[1, 10, 8]} />
      <meshStandardMaterial color="#fffaf0" roughness={1} transparent opacity={0.85} />
    </instancedMesh>
  )
}

export function Grass({ bounds, reduced }: { bounds: Bounds; reduced: boolean }) {
  const mesh = useRef<InstancedMesh>(null)
  const blades = useMemo(() => grassLayout(bounds), [bounds])
  useFrame(({ clock }) => {
    const m = mesh.current
    if (!m) return
    blades.forEach((b, i) => {
      dummy.position.set(b.x, 0.12 * b.scale, b.z)
      dummy.rotation.set(0, b.rotation, reduced ? 0 : sway(b, clock.elapsedTime))
      dummy.scale.setScalar(b.scale)
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
    })
    m.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, Math.min(blades.length, MAX_GRASS)]} castShadow>
      <coneGeometry args={[0.05, 0.28, 4]} />
      <meshStandardMaterial color="#7bc65a" roughness={0.9} />
    </instancedMesh>
  )
}

/** Everything ambient in one mount; `reduced` freezes water, clouds and grass in a calm static frame. */
export function Atmosphere({ bounds, reduced, hour }: { bounds: Bounds; reduced: boolean; hour?: number }) {
  return <><Lights hour={hour} /><Water bounds={bounds} reduced={reduced} /><Clouds bounds={bounds} reduced={reduced} /><Grass bounds={bounds} reduced={reduced} /></>
}
