import { useEffect, useMemo, type ReactNode } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import type { CaptureFn } from '../wave2/contracts'
import { IslandTerrain } from './IslandTerrain'
import { lightFor, sunPosition } from './lighting'

/** Isometric start (azimuth 0.7 rad, as in the prototype), bounded orbit, dpr capped at 2. */
export const CAMERA = { position: [8.4, 5.2, 7.1] as [number, number, number], fov: 34, near: 0.1, far: 200 }
export const CONTROLS = { target: [0, 0.4, 0] as [number, number, number], enablePan: false, minDistance: 7, maxDistance: 20, minPolarAngle: 0.5, maxPolarAngle: 1.35, enableDamping: true }
export const DPR: [number, number] = [1, 2]

interface Renderer { render(scene: unknown, camera: unknown): void; domElement: HTMLCanvasElement; dispose(): void; forceContextLoss(): void }

/** Render the current frame explicitly, then encode the canvas, so capture never reads a cleared drawing buffer. */
export function makeCapture(gl: Renderer, scene: unknown, camera: unknown): CaptureFn {
  return () => new Promise<Blob>((resolve, reject) => {
    gl.render(scene, camera)
    gl.domElement.toBlob((b) => (b ? resolve(b) : reject(new Error('capture failed'))), 'image/png')
  })
}

export function releaseRenderer(gl: Pick<Renderer, 'dispose' | 'forceContextLoss'>) { gl.dispose(); gl.forceContextLoss() }

// Registers capture whenever the renderer or callback changes, but releases the renderer only on
// unmount: a new (inline) onCaptureReady must never dispose a live WebGL context.
function Registrar({ onCaptureReady }: { onCaptureReady?: (c: CaptureFn) => void }) {
  const { gl, scene, camera } = useThree()
  useEffect(() => { onCaptureReady?.(makeCapture(gl, scene, camera)) }, [gl, scene, camera, onCaptureReady])
  useEffect(() => () => releaseRenderer(gl), [gl])
  return null
}

export function IslandScene({ hour = 12, children, onCaptureReady }: { hour?: number; children?: ReactNode; onCaptureReady?: (c: CaptureFn) => void }) {
  const rig = useMemo(() => lightFor(hour), [hour])
  return (
    <Canvas data-testid="island" dpr={DPR} camera={CAMERA} shadows>
      <hemisphereLight args={[rig.sky, rig.ground, rig.hemiIntensity]} />
      <directionalLight color={rig.sun} intensity={rig.sunIntensity} position={sunPosition(hour)} castShadow />
      <IslandTerrain />
      {children}
      <OrbitControls {...CONTROLS} />
      <Registrar onCaptureReady={onCaptureReady} />
    </Canvas>
  )
}
