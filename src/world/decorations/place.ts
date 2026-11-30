import type { Decoration, DecorationKind, WorldLayout } from '../contracts'

/** Pond footprint radius (world units); the pond sits on the open ring west of the oldest district. */
export const POND_RADIUS = 1.2
/**
 * Pure and deterministic. Only the apron (just north of each district, by its sign) and the ring west of the
 * oldest district are used, so nothing ever lands on a plant tile (tiles live inside district bounds).
 */
export function placeDecorations(layout: Pick<WorldLayout, 'districts'>, kinds: readonly DecorationKind[]): Decoration[] {
  const out: Decoration[] = []
  const on = (k: DecorationKind) => kinds.includes(k)
  const add = (kind: DecorationKind, x: number, z: number, rotation = 0) => out.push({ id: `${kind}-${x.toFixed(2)}_${z.toFixed(2)}`, kind, x, z, rotation })
  const ds = layout.districts // oldest first
  for (const { bounds: b } of ds) {
    for (let x = b.minX + 0.5; x < b.maxX; x++) {
      if (on('path')) add('path', x, b.minZ - 1.3, (x * 37) % 0.6 - 0.3) // stepping stones, slightly staggered
      if (on('fence')) add('fence', x, b.minZ - 0.3)
    }
    if (on('lantern')) { add('lantern', b.minX - 0.4, b.minZ - 0.4); add('lantern', b.maxX + 0.4, b.minZ - 0.4) }
  }
  if (on('pond') && ds.length) add('pond', ds[0].bounds.minX - 1 - POND_RADIUS - 0.2, (ds[0].bounds.minZ + ds[0].bounds.maxZ) / 2)
  return out
}
