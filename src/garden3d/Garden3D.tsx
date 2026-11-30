import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { PerspectiveCamera, Vector3 } from 'three'
import type { IslandProps, Placement } from '../wave2/contracts'
import { CAMERA, CONTROLS, IslandScene, makeCapture } from './IslandScene'
import { InstancedPlants, type FrameRef } from './InstancedPlants'
import { PlantPins } from './PlantPins'
import { usePlantMotion } from './usePlantMotion'
/** Share framing: the start view's direction, pulled back until the island and every plant fit, whatever the orbit. */
export function canonicalCamera(placements: Placement[], aspect: number): PerspectiveCamera {
  const cam = new PerspectiveCamera(CAMERA.fov, aspect, CAMERA.near, CAMERA.far), v = CAMERA.fov * Math.PI / 360
  const radius = Math.max(4.7, ...placements.map((p) => Math.hypot(p.x, p.z) + 1)), target = new Vector3(...CONTROLS.target)
  cam.position.set(...CAMERA.position).sub(target).setLength(Math.hypot(radius, 2.5) / Math.sin(Math.min(v, Math.atan(Math.tan(v) * aspect)))).add(target)
  cam.lookAt(target)
  cam.updateMatrixWorld()
  return cam
}
/** Publishes capture one frame after (re)arming, i.e. once that frame has rendered; earlier captures reject once replaced or torn down. */
function CapturePublisher({ placements, onCaptureReady }: Pick<IslandProps, 'placements' | 'onCaptureReady'>) {
  const { gl, scene, size } = useThree()
  const armed = useRef<{ alive: boolean; frames: number } | null>(null), publish = useRef(onCaptureReady)
  publish.current = onCaptureReady // latest callback, so an inline one never re-arms (and never loops)
  useEffect(() => {
    const life: { alive: boolean; frames: number } = (armed.current = { alive: true, frames: 0 })
    return () => { life.alive = false; armed.current = null }
  }, [JSON.stringify(placements), size.width, size.height])
  useFrame(() => {
    const life = armed.current // useFrame callbacks run before their frame renders, so wait one frame
    if (!life || !publish.current || life.frames++ < 1) return
    armed.current = null
    const capture = makeCapture(gl, scene, canonicalCamera(placements, size.width / Math.max(1, size.height)))
    publish.current(() => (life.alive ? capture() : Promise.reject(new Error('garden closed'))))
  })
  return null
}
/** The 3D garden: island, instanced plants with sway and a drop-in bounce, numbered pins and PNG capture. */
export default function Garden3D({ plants, placements, reducedMotion, selectedId, onSelect, children, onCaptureReady }: IslandProps) {
  const key = plants.map((p) => p.sessionId).join('\n')
  const ids = useMemo(() => (key ? key.split('\n') : []), [key]) // stable identity, so sway never restarts
  const [hydrated, setHydrated] = useState(false) // plants present at mount are stored: they never animate
  useEffect(() => setHydrated(true), [])
  const frames: FrameRef = useRef(null) // usePlantMotion writes each frame here; InstancedPlants applies it in useFrame
  usePlantMotion(ids, hydrated, reducedMotion, (f) => { frames.current = f })
  return <IslandScene hour={new Date().getHours()}>
    <InstancedPlants plants={plants} placements={placements} frames={frames} />
    <PlantPins items={ids.map((id) => ({ id }))} placements={placements} selectedId={selectedId} onSelect={onSelect} />
    {children}
    <CapturePublisher placements={placements} onCaptureReady={onCaptureReady} />
  </IslandScene>
}
