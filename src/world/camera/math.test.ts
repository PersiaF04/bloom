import { OrthographicCamera, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { ZOOM_MAX, ZOOM_MIN, clampTarget, clampZoom, damp, step, fitZoom, isTap, keyVector, keyboardScoped, panDelta, pinchZoom, wheelZoom } from './math'
import { AZIMUTH, ELEVATION, framedZoom, lookPoint, shouldRefitOnInsets } from './math'
import { layoutWorld } from '../layout'

/** Projects the plot's corners through a real three.js camera posed like CameraRig; returns the largest |NDC|. */
function reach(bounds: typeof b, at: { x: number; z: number }, w: number, h: number) {
  const cam = new OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 0.1, 400), r = 60 * Math.cos(ELEVATION)
  cam.position.set(at.x + r * Math.sin(AZIMUTH), 60 * Math.sin(ELEVATION), at.z + r * Math.cos(AZIMUTH))
  cam.zoom = fitZoom(bounds, w, h, at); cam.lookAt(at.x, 0, at.z); cam.updateProjectionMatrix(); cam.updateMatrixWorld()
  let max = 0
  for (const x of [bounds.minX, bounds.maxX]) for (const z of [bounds.minZ, bounds.maxZ]) {
    const p = new Vector3(x, 0, z).project(cam); max = Math.max(max, Math.abs(p.x), Math.abs(p.y))
  }
  return max
}

const b = { minX: -6, maxX: 6, minZ: -6, maxZ: 6 }
describe('camera math', () => {
  it('clamps target to bounds and zoom to range', () => {
    expect(clampTarget({ x: 99, z: -99, zoom: 1e6 }, b)).toEqual({ x: 6, z: -6, zoom: ZOOM_MAX })
    expect(clampZoom(0)).toBe(ZOOM_MIN)
  })
  it('home fit contains the plot at mobile and desktop aspect ratios', () => {
    const m = fitZoom(b, 390, 844), d = fitZoom(b, 1440, 900)
    expect(m).toBeLessThan(d)
    expect(m * 14 * Math.SQRT2).toBeLessThanOrEqual(390 + 1e-6)
    expect(fitZoom({ minX: 0, maxX: 40, minZ: 0, maxZ: 40 }, 390, 844)).toBeGreaterThanOrEqual(ZOOM_MIN)
    expect(fitZoom(b, 1440, 900)).toBeGreaterThan(fitZoom({ minX: 0, maxX: 40, minZ: 0, maxZ: 40 }, 1440, 900))
  })
  it('fits the whole island with margin from an off-centre home target (the newest district)', () => {
    const one = layoutWorld([{ id: 'a', at: 0, kind: 'session' }], undefined, 0)
    const many = layoutWorld(Array.from({ length: 24 }, (_, i) => ({ id: `s${i}`, at: i * 864e5 / 2, kind: 'session' as const })), undefined, 0)
    for (const l of [one, many]) for (const [w, h] of [[1440, 900], [390, 844]]) {
      const r = reach(l.bounds, l.home, w, h)
      expect(r, `${w}x${h}`).toBeLessThan(0.98) // every corner on screen, with a margin
      expect(r, `${w}x${h}`).toBeGreaterThan(0.6) // and not lost in the middle of the viewport
    }
    const mid = [(many.bounds.minX + many.bounds.maxX) / 2, (many.bounds.minZ + many.bounds.maxZ) / 2]
    expect([many.home.x, many.home.z]).not.toEqual(mid) // the off-centre case the old centred fit cropped
  })
  it('frames the island in the free band between the headline and the tray, centred there', () => {
    const l = layoutWorld([{ id: 'a', at: 0, kind: 'session' }], undefined, 0)
    for (const [w, h, top, bottom, right] of [[1440, 900, 200, 40, 0], [390, 844, 180, 60, 0], [1440, 900, 76, 153, 408]]) {
      const insets = { top, bottom, right }, zoom = framedZoom(l.bounds, w, h, l.home, insets), at = lookPoint({ ...l.home, zoom }, insets)
      const cam = new OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 0.1, 400), r = 60 * Math.cos(ELEVATION)
      cam.position.set(at.x + r * Math.sin(AZIMUTH), 60 * Math.sin(ELEVATION), at.z + r * Math.cos(AZIMUTH))
      cam.zoom = zoom; cam.lookAt(at.x, 0, at.z); cam.updateProjectionMatrix(); cam.updateMatrixWorld()
      const py = (x: number, z: number) => (1 - new Vector3(x, 0, z).project(cam).y) * h / 2 // screen px from the top
      const ys = [l.bounds.minX, l.bounds.maxX].flatMap((x) => [l.bounds.minZ, l.bounds.maxZ].map((z) => py(x, z)))
      expect(Math.min(...ys), `${w}x${h}`).toBeGreaterThan(top) // clear of the headline
      expect(Math.max(...ys), `${w}x${h}`).toBeLessThan(h - bottom) // clear of the tray
      expect(py(l.home.x, l.home.z)).toBeCloseTo(top + (h - top - bottom) / 2, 0) // home sits mid-band
      const px = (x: number, z: number) => (new Vector3(x, 0, z).project(cam).x + 1) * w / 2, xs = [l.bounds.minX, l.bounds.maxX].flatMap((x) => [l.bounds.minZ, l.bounds.maxZ].map((z) => px(x, z)))
      expect(Math.max(...xs), `${w}x${h}`).toBeLessThan(w - right) // clear of the log column
      expect(px(l.home.x, l.home.z)).toBeCloseTo((w - right) / 2, 0) // and centred left of it
    }
  })
  it('wheel and pinch zoom are monotonic and clamped', () => {
    expect(wheelZoom(50, -100)).toBeGreaterThan(50)
    expect(wheelZoom(50, 100)).toBeLessThan(50)
    expect(pinchZoom(50, 100, 200)).toBe(100)
    expect(pinchZoom(100, 10, 1000)).toBe(ZOOM_MAX)
  })
  it('drag pan moves opposite to the drag and scales with zoom', () => {
    const p = panDelta(100, 0, 50), q = panDelta(100, 0, 100)
    expect(Math.hypot(p.x, p.z)).toBeCloseTo(2)
    expect(Math.hypot(q.x, q.z)).toBeCloseTo(1)
    expect(panDelta(0, 0, 50).x).toBeCloseTo(0)
  })
  it('distinguishes taps from drags', () => { expect(isTap(3)).toBe(true); expect(isTap(20)).toBe(false) })
  it('damping converges without overshoot and is frame-rate independent', () => {
    const a = damp(damp(0, 10, 9, 1 / 120), 10, 9, 1 / 120), c = damp(0, 10, 9, 1 / 60)
    expect(a).toBeCloseTo(c)
    expect(damp(0, 10, 9, 5)).toBeLessThanOrEqual(10)
  })
  it('reduced motion moves immediately, normal motion eases', () => {
    const c = { x: 0, z: 0, zoom: 20 }, g = { x: 5, z: 5, zoom: 40 }
    expect(step(c, g, 1 / 60, true)).toEqual(g)
    const s = step(c, g, 1 / 60, false)
    expect(s.x).toBeGreaterThan(0); expect(s.x).toBeLessThan(5)
  })
  it('keys: opposite keys cancel, none gives null', () => {
    expect(keyVector(['a', 'd'])).toBeNull()
    expect(keyVector([])).toBeNull()
    expect(keyVector(['ArrowUp'])).not.toBeNull()
  })
  it('keyboard is ignored in inputs and with modifiers', () => {
    expect(keyboardScoped({ target: document.createElement('input') })).toBe(false)
    expect(keyboardScoped({ target: document.createElement('textarea') })).toBe(false)
    expect(keyboardScoped({ target: document.createElement('div') })).toBe(true)
    expect(keyboardScoped({ target: document.body, metaKey: true })).toBe(false)
  })
})

describe("shouldRefitOnInsets", () => {
  it("refits on mount and on the first measurement only", () => {
    expect(shouldRefitOnInsets(null, { top: 0, bottom: 0 })).toBe(true)
    expect(shouldRefitOnInsets({ top: 0, bottom: 0 }, { top: 60, bottom: 133 })).toBe(true)
  })
  it("does not refit when a measured HUD resizes (tray height change after a session starts)", () => {
    expect(shouldRefitOnInsets({ top: 60, bottom: 133 }, { top: 60, bottom: 108 })).toBe(false)
    expect(shouldRefitOnInsets({ top: 60, bottom: 108 }, { top: 60, bottom: 133 })).toBe(false)
  })
})
