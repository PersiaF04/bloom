import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode } from 'react'
import { useFrame, useThree, type RootState } from '@react-three/fiber'
import { Vector3, type Camera, type OrthographicCamera } from 'three'
import { IslandScene, makeCapture } from '../garden3d/IslandScene'
import type { CameraApi, Selection, WorldHandle, WorldModel } from './contracts'
import { CameraRig } from './camera/CameraRig'
import { fitZoom, type Insets } from './camera/math'
import { TerrainTiles } from './terrain/TerrainTiles'
import { WorldPlants } from './plants'
import { SelectedPlantCard } from './selection'
import { FocusEffects } from './effects/FocusEffects'
import { Atmosphere } from './atmosphere/Atmosphere'
import { useLocalHour } from './atmosphere/clock'
import { Creatures } from './creatures/Creatures'
import { Decorations } from './decorations/Decorations'
export interface WorldCanvasProps { model: WorldModel; selection?: Pick<Selection, 'selectedId' | 'select'>; reducedMotion?: boolean
  onReady?: (h: WorldHandle) => void; children?: ReactNode; insets?: Insets } // insets: HUD px over the canvas // children: extra in-scene layers (ambience)
type Three = Pick<RootState, 'gl' | 'scene' | 'camera' | 'size'>
const ORTHO = { position: [40, 35, 40], zoom: 40, near: 0.1, far: 400 }
/** The rig's camera moved to the home target and fit zoom; the live camera is never touched. */
export function homeCamera(live: Camera, model: Pick<WorldModel, 'home' | 'bounds'>, width: number, height: number): Camera {
  const cam = live.clone() as OrthographicCamera, dir = live.getWorldDirection(new Vector3())
  const look = live.position.clone().addScaledVector(dir, -live.position.y / (dir.y || -1)) // where the view meets y=0
  cam.position.sub(look).add(new Vector3(model.home.x, 0, model.home.z))
  cam.zoom = fitZoom(model.bounds, width, height, model.home); cam.updateProjectionMatrix(); cam.updateMatrixWorld()
  return cam
}
/** Publishes the R3F internals, then flags ready after the second frame callback, i.e. once a frame has rendered. */
function Bridge({ three, onFirstFrame }: { three: { current: Three | null }; onFirstFrame: () => void }) {
  const frames = useRef(0); three.current = useThree()
  useFrame(() => { if (frames.current++ === 1) onFirstFrame() }); return null
}
/** The 3D world: orthographic rig, tiles, instanced plants, effects, atmosphere, creatures, decorations, card. Lazy: default export. */
const WorldCanvas = forwardRef<WorldHandle | null, WorldCanvasProps>(function WorldCanvas({ model, selection, reducedMotion = false, onReady, children, insets }, ref) {
  const three = useRef<Three | null>(null), rig = useRef<CameraApi>(null), hour = useLocalHour()
  const [ready, setReady] = useState(false), [hydrated, setHydrated] = useState(false), [clock, setClock] = useState<number>()
  useEffect(() => setHydrated(true), []) // tiles present at mount never rise
  const latest = useRef(model); latest.current = model
  const api = useMemo<WorldHandle>(() => {
    const t = () => three.current!, home = () => homeCamera(t().camera, latest.current, t().size.width, t().size.height)
    return {
      home: () => rig.current?.home(), focus: (x, z, zoom) => rig.current?.focus(x, z, zoom), target: () => rig.current!.target(),
      capturePng: () => (three.current ? makeCapture(t().gl, t().scene, home())() : Promise.reject(new Error('world closed'))),
      canvas: () => three.current?.gl.domElement ?? null,
      renderFrame: (c) => { if (c !== undefined) setClock(c); t().gl.render(t().scene, home()) },
    }
  }, [])
  useImperativeHandle(ref, () => (ready ? api : (null as unknown as WorldHandle)), [ready, api])
  useEffect(() => { if (ready) onReady?.(api) }, [ready]) // api is stable; onReady fires once per ready
  const plants = useMemo(() => (clock === undefined ? model.plants : model.plants.filter((p) => p.at <= clock)), [model.plants, clock])
  const shown = plants === model.plants ? model : { ...model, plants }
  return (
    <IslandScene slots={{ camera: ORTHO, orthographic: true, lights: null, terrain: null, controls: null, attrs: { 'data-testid': 'world', 'data-ready': ready } }}>
      <CameraRig ref={rig} bounds={model.bounds} home={model.home} reducedMotion={reducedMotion} insets={insets} />
      <Atmosphere bounds={model.bounds} reduced={reducedMotion} hour={hour} />
      <TerrainTiles model={model} hydrated={hydrated} reduced={reducedMotion} />
      <Decorations decorations={model.decorations} hour={hour} />
      <WorldPlants plants={plants} active={model.active} reduced={reducedMotion} onPick={(id) => selection?.select(id, 'world')} />
      <FocusEffects model={shown} selectedId={selection?.selectedId ?? null} reduced={reducedMotion} />
      <Creatures plants={plants} bounds={model.bounds} reducedMotion={reducedMotion} />
      <SelectedPlantCard plants={plants} selectedId={selection?.selectedId ?? null} onClose={() => selection?.select(null)} />
      {children}
      <Bridge three={three} onFirstFrame={() => setReady(true)} />
    </IslandScene>
  )
})
export default WorldCanvas
