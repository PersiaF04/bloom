import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { CAMERA, CONTROLS, DPR, IslandScene, makeCapture, releaseRenderer } from './IslandScene'
import { RENDERER, lightFor, sunPosition } from './lighting'
const h = vi.hoisted(() => ({ canvas: {} as Record<string, unknown> }))
vi.mock('@react-three/fiber', () => ({ useThree: () => ({ gl: { dispose() {}, forceContextLoss() {} } }), Canvas: ({ children, ...p }: { children: ReactNode }) => { h.canvas = p; return <div data-testid={(p as { 'data-testid': string })['data-testid']}>{children}</div> } }))
vi.mock('@react-three/drei', () => ({ OrbitControls: () => <i data-part="orbit" /> }))
vi.mock('./IslandTerrain', () => ({ IslandTerrain: () => <i data-part="terrain" /> }))

describe('scene configuration', () => {
  it('uses capped dpr and a bounded isometric orbit', () => {
    expect(DPR).toEqual([1, 2])
    expect(CAMERA.position[1]).toBeGreaterThan(0)
    expect(CONTROLS.enablePan).toBe(false)
    expect(CONTROLS.minDistance).toBeLessThan(CONTROLS.maxDistance)
    expect(CONTROLS.maxPolarAngle).toBeLessThan(Math.PI / 2)
    expect(Math.hypot(...CAMERA.position)).toBeGreaterThan(CONTROLS.minDistance)
  })
})

describe('lighting bands', () => {
  it.each([[6, 'dawn'], [12, 'day'], [18, 'dusk'], [23, 'night'], [3, 'night'], [30, 'dawn'], [-1, 'night']])('hour %i is %s', (h, name) => {
    expect(lightFor(h).name).toBe(name)
  })
  it('is dimmest at night and moves the sun across the day', () => {
    expect(lightFor(23).sunIntensity).toBeLessThan(lightFor(12).sunIntensity)
    expect(sunPosition(6)[0]).not.toBe(sunPosition(18)[0])
  })
})

describe('capture and cleanup', () => {
  const mk = (blob: Blob | null) => {
    const order: string[] = []
    const gl = { render: vi.fn(() => order.push('render')), domElement: { toBlob: (cb: (b: Blob | null) => void) => { order.push('toBlob'); cb(blob) } } as unknown as HTMLCanvasElement, dispose: vi.fn(), forceContextLoss: vi.fn() }
    return { gl, order }
  }
  it('renders before encoding and resolves a PNG blob', async () => {
    const blob = new Blob(['x'], { type: 'image/png' })
    const { gl, order } = mk(blob)
    await expect(makeCapture(gl, {}, {})()).resolves.toBe(blob)
    expect(order).toEqual(['render', 'toBlob'])
  })
  it('rejects when the canvas cannot encode', async () => {
    await expect(makeCapture(mk(null).gl, {}, {})()).rejects.toThrow('capture failed')
  })
  it('releases the renderer and its context', () => {
    const { gl } = mk(null)
    releaseRenderer(gl)
    expect(gl.dispose).toHaveBeenCalled()
    expect(gl.forceContextLoss).toHaveBeenCalled()
  })
})
describe('override slots', () => {
  const parts = (c: HTMLElement) => [...c.querySelectorAll('[data-part]')].map((e) => e.getAttribute('data-part'))
  it('keeps the wave-2 island when no slot is given', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {}) // jsdom renders R3F intrinsics (lights) as unknown tags
    const { container } = render(<IslandScene />)
    expect([parts(container), !!container.querySelector('hemisphereLight')]).toEqual([['terrain', 'orbit'], true])
    expect(h.canvas).toMatchObject({ 'data-testid': 'island', dpr: DPR, camera: CAMERA })
  })
  it('lets world mode drop orbit, terrain and lights and swap the camera', () => {
    const camera = { zoom: 40 }, { container } = render(<IslandScene slots={{ camera, orthographic: true, lights: null, terrain: null, controls: null, attrs: { 'data-testid': 'world' } }} />)
    expect([parts(container), container.querySelector('hemisphereLight')]).toEqual([[], null])
    expect(h.canvas).toMatchObject({ 'data-testid': 'world', dpr: [1, 2], camera, orthographic: true, gl: RENDERER })
  })
})
