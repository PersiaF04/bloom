import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Placement, Plant3DSpec } from '../wave2/contracts'
import { InstancedPlants, type Frame, type FrameRef, type PickFn } from '../garden3d/InstancedPlants'
import { growProgress, growScale, swayAngle } from '../garden3d/motion'
import { hashId } from '../garden3d/spec'
import { liveGrowth, WILTED_SCALE } from './growth'
import type { ActiveFocus, PlantKind, Slot, WorldPlant } from './contracts'

export type Pos = Pick<Slot, 'x' | 'z' | 'rotation'>
export interface LayerInput { plants: Plant3DSpec[]; placements: Placement[]; wilted: Set<string>; targets: Map<string, number> }
export interface Motion { ready: boolean; kinds: Map<string, PlantKind>; born: Map<string, number>; shown: Map<string, number> }
export const newMotion = (): Motion => ({ ready: false, kinds: new Map(), born: new Map(), shown: new Map() })

/** World plants -> wave-2 instancing inputs (species reused, never rebuilt). Positions stick per id: the running session
 *  keeps its reserved tile when it completes or wilts. Targets are age scales; wilted stems are drawn small already. */
export function layerInput(plants: WorldPlant[], live: { id: string; slot: Slot } | null, pos: Map<string, Pos>): LayerInput {
  const out: LayerInput = { plants: [], placements: [], wilted: new Set(), targets: new Map() }
  plants.forEach((p, pin) => {
    const at = pos.get(p.id) ?? (live?.id === p.id ? live.slot : p.slot), wilted = p.kind === 'attempt' || p.growth.stage === 'wilted'
    pos.set(p.id, { x: at.x, z: at.z, rotation: at.rotation })
    out.plants.push({ ...p.spec, sessionId: p.id })
    out.placements.push({ sessionId: p.id, x: at.x, z: at.z, rotation: at.rotation, pin })
    if (wilted) out.wilted.add(p.id)
    out.targets.set(p.id, wilted ? p.growth.scale / WILTED_SCALE : p.growth.scale)
  })
  return out
}

/** Marks entry bounces: ids new since the first build (replay pop-in) and live plants that just completed. */
export function markEntries(m: Motion, plants: WorldPlant[], now: number): void {
  for (const p of plants) if (m.ready && (!m.kinds.has(p.id) || (m.kinds.get(p.id) === 'live' && p.kind === 'session'))) m.born.set(p.id, now)
  m.kinds = new Map(plants.map((p) => [p.id, p.kind]))
  m.ready = true
}

/** One frame: ease each plant toward its age (or live timer) scale, times the grow bounce, plus sway. */
export function stepFrames(targets: Map<string, number>, m: Motion, live: ActiveFocus | null, now: number, dt: number, reduced: boolean): Map<string, Frame> {
  const frames = new Map<string, Frame>()
  for (const [id, base] of targets) {
    const target = live?.id === id ? liveGrowth(live.progress).scale : base
    const prev = m.shown.get(id) ?? target, s = reduced ? target : prev + (target - prev) * Math.min(1, dt * 4)
    m.shown.set(id, s)
    const b = m.born.get(id), k = b === undefined || reduced ? 1 : growProgress(now, b)
    if (k >= 1) m.born.delete(id)
    const g = growScale(k, reduced)
    frames.set(id, { sway: swayAngle(now / 1000, hashId(id) % 7, reduced), scale: [s * g[0], s * g[1], s * g[2]], drop: k < 1 ? Math.max(0, 1 - g[1]) * 1.6 : 0 })
  }
  return frames
}

/** The world's plant layer: wave-2 InstancedPlants + motion, driven by the WorldModel and the active focus. */
export function WorldPlants({ plants, active, reduced = false, onPick }: { plants: WorldPlant[]; active: ActiveFocus | null; reduced?: boolean; onPick?: PickFn }) {
  const pos = useRef(new Map<string, Pos>()).current, motion = useRef(newMotion()).current
  const liveId = active?.id, liveSlot = active?.slot
  const input = useMemo(() => layerInput(plants, liveId && liveSlot ? { id: liveId, slot: liveSlot } : null, pos), [plants, liveId, liveSlot, pos])
  useEffect(() => markEntries(motion, plants, performance.now()), [plants, motion])
  const activeRef = useRef(active), frames: FrameRef = useRef(null)
  useEffect(() => { activeRef.current = active }, [active]) // live progress read per frame: no instance rebuild per tick
  useFrame((_, dt) => { frames.current = stepFrames(input.targets, motion, activeRef.current, performance.now(), dt, reduced) })
  return <InstancedPlants plants={input.plants} placements={input.placements} wilted={input.wilted} frames={frames} onPick={onPick} />
}
