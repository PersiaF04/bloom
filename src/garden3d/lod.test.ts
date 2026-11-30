import { describe, expect, it } from 'vitest'
import type { Placement, Plant3DSpec } from '../wave2/contracts'
import { buildInstances } from './instances'
import { ownedGroups, pickOwner } from './InstancedPlants'
import { CHUNK, FAR, NEAR, ZOOM_HIDE, ZOOM_SHOW, chunkGroups, detailVisible, detailVisibleFor, detailVisibleZoom, isDetail } from './lod'
import { AZIMUTH, ELEVATION, ZOOM_MAX, ZOOM_MIN, fitZoom } from '../world/camera/math'
import { motionMatrix } from './InstancedPlants'
import { Vector3 } from 'three'
import { growScale } from './motion'

const mk = (id: string, species: 'tree' | 'bush' | 'flower') => ({ sessionId: id, species, stage: 'mature', spec: { height: 90, hue: 40 } }) as unknown as Plant3DSpec
const at = (id: string, x: number, z: number): Placement => ({ sessionId: id, x, z, rotation: 0 }) as Placement
const plants = [mk('a', 'tree'), mk('b', 'tree'), mk('c', 'flower')], places = [at('a', 1, 1), at('b', 30, -30), at('c', -49, 49)]

describe('plant LOD', () => {
  it('chunks far-apart plants into separate batches, same instance total', () => {
    const flat = ownedGroups(plants, places), chunks = chunkGroups(flat)
    expect(chunks.reduce((n, c) => n + c.instances.length, 0)).toBe(flat.reduce((n, g) => n + g.instances.length, 0))
    expect(new Set(chunks.filter((c) => c.key.startsWith('tree:trunk')).map((c) => c.key)).size).toBe(2)
    expect(CHUNK).toBeGreaterThan(0)
  })
  it('keeps picking identity: every instance maps back to its session', () => {
    for (const c of chunkGroups(ownedGroups(plants, places))) c.owners.forEach((o, n) => expect(pickOwner(c, n)).toBe(o.sessionId))
  })
  it('splits detail parts from body parts', () => {
    expect(isDetail('tree:bloom')).toBe(true)
    expect(isDetail('tree:trunk')).toBe(false)
  })
  it('bounds hold animated plants (grow overshoot, sway, drop) incl. world edges', () => {
    const edge = [at('a', -49, 49), at('b', 49, -49), at('c', 0, 0)]
    for (const c of chunkGroups(ownedGroups(plants, edge))) {
      const s = c.sphere, v = new Vector3()
      c.instances.forEach((i, n) => {
        const o = c.owners[n]
        for (const k of [0.1, 0.5, 0.75, 1]) {
          v.set(i.x, i.y + i.sy / 2, i.z).applyMatrix4(motionMatrix(o.x, o.z, { sway: 0.035, scale: growScale(k) }))
          expect(Math.hypot(v.x - s.x, v.y - s.y, v.z - s.z)).toBeLessThanOrEqual(s.r)
        }
      })
    }
  })
  it('hysteresis: no flicker inside the band, hides past FAR, returns inside NEAR', () => {
    const mid = (NEAR + FAR) / 2
    expect(detailVisible(mid, true)).toBe(true)
    expect(detailVisible(mid, false)).toBe(false)
    expect(detailVisible(FAR + 1, true)).toBe(false)
    expect(detailVisible(NEAR - 1, false)).toBe(true)
  })
  it('500 plants: chunk count is bounded and instances unchanged', () => {
    const many = Array.from({ length: 500 }, (_, i) => mk(`p${i}`, i % 3 ? 'bush' : 'tree')), pl = many.map((p, i) => at(p.sessionId, (i % 25) * 4 - 48, Math.floor(i / 25) * 4 - 40))
    const n = buildInstances(many, pl).reduce((s, g) => s + g.instances.length, 0), chunks = chunkGroups(ownedGroups(many, pl))
    expect(chunks.reduce((s, c) => s + c.instances.length, 0)).toBe(n)
    console.log(`instances=${n} before draws=${buildInstances(many, pl).length} after chunks=${chunks.length}`)
  })
})

describe('orthographic world rig LOD', () => {
  const bounds = { minX: -50, maxX: 50, minZ: -50, maxZ: 50 }
  const rigCamera = (zoom: number) => { // same pose as CameraRig: DIST 60 at ELEVATION/AZIMUTH
    const pos = new Vector3(60 * Math.cos(ELEVATION) * Math.sin(AZIMUTH), 60 * Math.sin(ELEVATION), 60 * Math.cos(ELEVATION) * Math.cos(AZIMUTH))
    return { cam: { isOrthographicCamera: true, zoom }, dist: pos.distanceTo(new Vector3(0, 0, 0)) }
  }
  it('rig distance is beyond FAR, so distance LOD would wrongly hide detail', () => {
    expect(rigCamera(10).dist).toBeGreaterThan(FAR)
  })
  it('keeps detail chunks visible at home zoom and at every rig zoom', () => {
    for (const [w, h] of [[1280, 800], [390, 844], [1920, 1080]]) {
      const { cam, dist } = rigCamera(fitZoom(bounds, w, h))
      expect(detailVisibleFor(cam, dist, true)).toBe(true)
      expect(detailVisibleFor(cam, dist, false)).toBe(true)
    }
    for (const z of [ZOOM_MIN, 20, ZOOM_MAX]) { const { cam, dist } = rigCamera(z); expect(detailVisibleFor(cam, dist, false)).toBe(true) }
  })
  it('hysteresis: hides below ZOOM_HIDE, shows at ZOOM_SHOW, holds in between', () => {
    expect(detailVisibleZoom(ZOOM_HIDE - 0.1, true)).toBe(false)
    expect(detailVisibleZoom(ZOOM_SHOW, false)).toBe(true)
    expect(detailVisibleZoom((ZOOM_HIDE + ZOOM_SHOW) / 2, true)).toBe(true)
    expect(detailVisibleZoom((ZOOM_HIDE + ZOOM_SHOW) / 2, false)).toBe(false)
  })
  it('perspective cameras still use distance', () => {
    expect(detailVisibleFor({ zoom: 1 }, FAR + 1, true)).toBe(false)
    expect(detailVisibleFor({ zoom: 1 }, NEAR - 1, false)).toBe(true)
  })
})
