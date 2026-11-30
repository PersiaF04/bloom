import { describe, expect, it } from 'vitest'
import { ZOOM_MAX, ZOOM_MIN, clampTarget, clampZoom, damp, step, fitZoom, isTap, keyVector, keyboardScoped, panDelta, pinchZoom, wheelZoom } from './math'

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
