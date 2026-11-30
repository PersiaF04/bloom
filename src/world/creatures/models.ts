import { BufferGeometry, Color, ConeGeometry, CylinderGeometry, Float32BufferAttribute, SphereGeometry } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Kind } from './brain'

type V3 = [number, number, number]
/** One coloured primitive, baked into vertex colours so a whole creature is a single instanced draw. */
function part(g: BufferGeometry, color: string, at: V3, scale: V3 = [1, 1, 1], tiltX = 0): BufferGeometry {
  g.scale(...scale); g.rotateX(tiltX); g.translate(...at)
  const out = g.toNonIndexed(), c = new Color(color), n = out.getAttribute('position').count
  out.setAttribute('color', new Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3))
  return out
}
const ball = (r: number) => new SphereGeometry(r, 7, 5)
const cone = (r: number, h: number, s = 5) => new ConeGeometry(r, h, s)
const rod = (r: number, h: number) => new CylinderGeometry(r, r, h, 5)
const W = '#f3ecd8', DARK = '#3b2a1c'

/** Chunky low-poly creatures facing +z, warm palette (honey, rust, bark, moss), no pink. */
const PARTS: Record<Kind, () => BufferGeometry[]> = {
  bee: () => [part(ball(0.07), '#f2c230', [0, 0, 0], [1, 0.9, 1.35]), part(rod(0.072, 0.035), DARK, [0, 0, -0.02], [1, 1, 1], Math.PI / 2),
    part(ball(0.045), W, [0.05, 0.06, 0], [1, 0.25, 0.7]), part(ball(0.045), W, [-0.05, 0.06, 0], [1, 0.25, 0.7])],
  butterfly: () => [part(rod(0.015, 0.14), DARK, [0, 0, 0], [1, 1, 1], Math.PI / 2),
    part(ball(0.08), '#e0913a', [0.08, 0, 0.01], [1, 0.12, 0.85]), part(ball(0.08), '#e0913a', [-0.08, 0, 0.01], [1, 0.12, 0.85])],
  bird: () => [part(ball(0.12), '#8a5a3c', [0, 0.1, 0], [0.9, 0.85, 1.3]), part(ball(0.08), '#9c6a45', [0, 0.2, 0.12]),
    part(cone(0.03, 0.08), '#f2b33d', [0, 0.19, 0.22], [1, 1, 1], Math.PI / 2), part(cone(0.06, 0.14, 4), '#6b4630', [0, 0.12, -0.18], [1, 0.4, 1], -Math.PI / 2),
    part(ball(0.08), '#6b4630', [0.1, 0.12, 0], [0.9, 0.25, 1]), part(ball(0.08), '#6b4630', [-0.1, 0.12, 0], [0.9, 0.25, 1])],
  rabbit: () => [part(ball(0.14), '#c9a47a', [0, 0.13, 0], [1, 0.9, 1.2]), part(ball(0.09), '#c9a47a', [0, 0.25, 0.13]),
    part(rod(0.025, 0.16), '#b48c63', [0.04, 0.38, 0.1]), part(rod(0.025, 0.16), '#b48c63', [-0.04, 0.38, 0.1]), part(ball(0.045), W, [0, 0.16, -0.16])],
  hedgehog: () => [part(cone(0.15, 0.3, 6), '#5a3f29', [0, 0.11, -0.02], [1, 0.8, 1], -Math.PI / 2), part(ball(0.11), '#7a5a3c', [0, 0.09, 0], [1, 0.75, 1.2]),
    part(cone(0.06, 0.12), '#d8b48a', [0, 0.08, 0.16], [1, 1, 1], Math.PI / 2), part(ball(0.02), DARK, [0, 0.08, 0.22])],
  frog: () => [part(ball(0.12), '#6f9a3c', [0, 0.08, 0], [1.1, 0.65, 1]), part(ball(0.04), '#e8d36a', [0.05, 0.16, 0.06]), part(ball(0.04), '#e8d36a', [-0.05, 0.16, 0.06]),
    part(ball(0.06), '#5c8432', [0.1, 0.04, -0.05], [0.8, 0.5, 1.4]), part(ball(0.06), '#5c8432', [-0.1, 0.04, -0.05], [0.8, 0.5, 1.4])],
}
const cache = new Map<Kind, BufferGeometry>()
export function creatureGeometry(kind: Kind): BufferGeometry {
  if (!cache.has(kind)) cache.set(kind, mergeGeometries(PARTS[kind]())!)
  return cache.get(kind)!
}
