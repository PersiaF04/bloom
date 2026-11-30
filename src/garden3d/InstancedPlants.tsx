import { useLayoutEffect, useMemo, useRef, type ReactElement } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, Frustum, Matrix4, Object3D, Sphere, Vector3, type InstancedMesh } from 'three'
import type { Placement, Plant3DSpec } from '../wave2/contracts'
import { buildInstances, type Group, type Shape } from './instances'
import type { PlantFrame } from './usePlantMotion'
import { chunkGroups, detailVisibleFor, type Chunk } from './lod'

export type Frame = PlantFrame & { drop?: number } // drop: explicit fall height; omitted = derived from undersize
export type FrameRef = { current: ReadonlyMap<string, Frame> | null } // motion frames: a ref, never React state
export interface OwnedGroup extends Group { owners: Placement[] } // + the placement owning each instance, same grouping as buildInstances
export function ownedGroups(plants: Plant3DSpec[], placements: Placement[], wilted?: ReadonlySet<string>): OwnedGroup[] {
  const at = new Map(placements.map((p) => [p.sessionId, p])), out = new Map<string, OwnedGroup>()
  for (const p of plants) {
    const pl = at.get(p.sessionId)
    for (const g of pl ? buildInstances([p], [pl], wilted) : []) {
      const o = out.get(g.key) ?? out.set(g.key, { ...g, instances: [], owners: [] }).get(g.key)!
      g.instances.forEach((i) => { o.instances.push(i); o.owners.push(pl!) })
    }
  }
  return [...out.values()]
}
const tmp = new Matrix4(), mat = new Matrix4()
/** Plant transform about its ground point: falls from 1.6 up while undersized, squash/stretch scale, then sway. */
export function motionMatrix(bx: number, bz: number, f: Frame, out = new Matrix4()): Matrix4 {
  return out.makeTranslation(-bx, 0, -bz).premultiply(tmp.makeScale(...f.scale)).premultiply(tmp.makeRotationZ(f.sway))
    .premultiply(tmp.makeTranslation(bx, f.drop ?? Math.max(0, 1 - f.scale[1]) * 1.6, bz))
}

const GEOMETRY: Record<Shape, ReactElement> = {
  cylinder: <cylinderGeometry args={[0.5, 0.7, 1, 6]} />,
  blob: <icosahedronGeometry args={[0.5, 1]} />,
}
/** The session owning a picked instance (raycast instanceId), or null. */
export const pickOwner = (g: OwnedGroup, instanceId?: number): string | null => (instanceId === undefined ? null : g.owners[instanceId]?.sessionId ?? null)
export type PickFn = (sessionId: string) => void
const dummy = new Object3D(), tint = new Color(), frustum = new Frustum(), pv = new Matrix4(), ctr = new Vector3()
function GroupMesh({ group, frames, onPick }: { group: Chunk; frames?: FrameRef; onPick?: PickFn }) {
  const ref = useRef<InstancedMesh>(null), base = useRef<Matrix4[]>([]), applied = useRef<unknown>(null)
  const shown = useRef(true)
  useFrame(({ camera }) => { // base transform x latest sway/grow frame, only when changed and in view
    const m = ref.current, f = frames?.current
    if (!m) return
    const s = group.sphere
    ctr.set(s.x, s.y, s.z)
    if (group.detail) m.visible = shown.current = detailVisibleFor(camera, camera.position.distanceTo(ctr), shown.current)
    frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    if (!m.visible || !frustum.intersectsSphere(m.boundingSphere!) || f === applied.current) return // culled: refresh when back in view
    group.owners.forEach((o, n) => { const fr = f?.get(o.sessionId); m.setMatrixAt(n, fr ? motionMatrix(o.x, o.z, fr, mat).multiply(base.current[n]) : base.current[n]) })
    m.instanceMatrix.needsUpdate = true
    applied.current = f
  })
  useLayoutEffect(() => {
    const m = ref.current
    if (!m) return
    group.instances.forEach((i, n) => {
      dummy.position.set(i.x, i.y, i.z)
      dummy.rotation.set(0, i.rotY, i.tilt)
      dummy.scale.set(i.sx, i.sy, i.sz)
      dummy.updateMatrix()
      base.current[n] = dummy.matrix.clone()
      m.setColorAt(n, tint.setHex(i.color))
    })
    m.count = group.instances.length
    m.boundingSphere = new Sphere(new Vector3(group.sphere.x, group.sphere.y, group.sphere.z), group.sphere.r) // conservative, covers sway/grow
    applied.current = base // stale: rewrite on the next frame
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  }, [group])
  return (
    <instancedMesh key={group.instances.length /* new capacity => fresh buffer */} ref={ref} args={[undefined, undefined, group.instances.length]} castShadow
      onClick={onPick && ((e) => { const id = pickOwner(group, e.instanceId); if (id) { e.stopPropagation(); onPick(id) } })}>
      {GEOMETRY[group.shape]}
      <meshStandardMaterial flatShading roughness={0.9} />
    </instancedMesh>
  )
}

/** One InstancedMesh per species/part: draw calls scale with species, not with sessions. */
export function InstancedPlants({ plants, placements, wilted, frames, onPick }: { plants: Plant3DSpec[]; placements: Placement[]; wilted?: ReadonlySet<string>; frames?: FrameRef; onPick?: PickFn }) {
  const groups = useMemo(() => chunkGroups(ownedGroups(plants, placements, wilted)), [plants, placements, wilted])
  return <group>{groups.map((g) => <GroupMesh key={g.key} group={g} frames={frames} onPick={onPick} />)}</group>
}
