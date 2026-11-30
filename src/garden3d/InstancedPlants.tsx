import { useLayoutEffect, useMemo, useRef, type ReactElement } from 'react'
import { Color, Object3D, type InstancedMesh } from 'three'
import type { Placement, Plant3DSpec } from '../wave2/contracts'
import { buildInstances, type Group, type Shape } from './instances'

const GEOMETRY: Record<Shape, ReactElement> = {
  cylinder: <cylinderGeometry args={[0.5, 0.7, 1, 6]} />,
  blob: <icosahedronGeometry args={[0.5, 1]} />,
}
const dummy = new Object3D(), tint = new Color()
function GroupMesh({ group }: { group: Group }) {
  const ref = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = ref.current
    if (!m) return
    group.instances.forEach((i, n) => {
      dummy.position.set(i.x, i.y, i.z)
      dummy.rotation.set(0, i.rotY, i.tilt)
      dummy.scale.set(i.sx, i.sy, i.sz)
      dummy.updateMatrix()
      m.setMatrixAt(n, dummy.matrix)
      m.setColorAt(n, tint.setHex(i.color))
    })
    m.count = group.instances.length
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  }, [group])
  return (
    <instancedMesh key={group.instances.length /* new capacity => fresh buffer */} ref={ref} args={[undefined, undefined, group.instances.length]} castShadow>
      {GEOMETRY[group.shape]}
      <meshStandardMaterial flatShading roughness={0.9} />
    </instancedMesh>
  )
}

/** One InstancedMesh per species/part: draw calls scale with species, not with sessions. */
export function InstancedPlants({ plants, placements, wilted }: { plants: Plant3DSpec[]; placements: Placement[]; wilted?: ReadonlySet<string> }) {
  const groups = useMemo(() => buildInstances(plants, placements, wilted), [plants, placements, wilted])
  return <group>{groups.map((g) => <GroupMesh key={g.key} group={g} />)}</group>
}
