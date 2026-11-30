import { act, render, screen } from '@testing-library/react'
import { createRef, type ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { OrthographicCamera, Vector3 } from 'three'
import type { WorldHandle, WorldModel } from './contracts'
const h = vi.hoisted(() => ({ frame: () => {}, props: {} as Record<string, Record<string, unknown>> }))
const gl = { render: vi.fn(), domElement: { toBlob: (cb: (b: Blob) => void) => cb(new Blob(['png'])) } }
const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 400); camera.position.set(30, 30, 30); camera.lookAt(0, 0, 0); camera.updateMatrixWorld()
vi.mock('@react-three/fiber', () => ({ useFrame: (cb: () => void) => { h.frame = cb }, useThree: () => ({ gl, scene: {}, camera, size: { width: 800, height: 600 } }) }))
const spy = (name: string) => (p: Record<string, unknown>) => { h.props[name] = p; return null }
vi.mock('../garden3d/IslandScene', async (orig) => ({ ...(await orig<object>()), IslandScene: ({ slots, children }: { slots: { attrs: object }; children: ReactNode }) => { h.props.scene = slots as never; return <div {...slots.attrs}>{children}</div> } }))
vi.mock('./camera/CameraRig', async () => ({ CameraRig: (await import('react')).forwardRef((p: Record<string, unknown>, ref) => spy('rig')({ ...p, ref })) }))
for (const [path, name] of [['./terrain/TerrainTiles', 'TerrainTiles'], ['./plants', 'WorldPlants'], ['./selection', 'SelectedPlantCard'], ['./effects/FocusEffects', 'FocusEffects'], ['./atmosphere/Atmosphere', 'Atmosphere'], ['./creatures/Creatures', 'Creatures'], ['./decorations/Decorations', 'Decorations']]) vi.doMock(path, () => ({ [name]: spy(name) }))
const model = { plants: [{ id: 'a', at: 1 }, { id: 'b', at: 5 }], districts: [], decorations: [], bounds: { minX: -4, maxX: 4, minZ: -4, maxZ: 4 }, home: { x: 2, z: -1, zoom: 40 }, active: null } as unknown as WorldModel
const mount = async (extra = {}) => {
  const { default: WorldCanvas, homeCamera } = await import('./WorldCanvas')
  const ref = createRef<WorldHandle | null>(), onReady = vi.fn(), select = vi.fn()
  return { ref, onReady, select, homeCamera, ...render(<WorldCanvas ref={ref} model={model} onReady={onReady} selection={{ selectedId: 'a', select }} {...extra} />) }
}
describe('WorldCanvas with mocked R3F (proves composition and lifecycle, not visible WebGL)', () => {
  it('replaces island orbit, terrain and lights with the world layers, orthographic', async () => {
    const { select } = await mount({ reducedMotion: true })
    expect(h.props.scene).toMatchObject({ orthographic: true, lights: null, terrain: null, controls: null })
    for (const n of ['rig', 'TerrainTiles', 'WorldPlants', 'SelectedPlantCard', 'FocusEffects', 'Atmosphere', 'Creatures', 'Decorations']) expect(h.props[n]).toBeDefined()
    expect(h.props.Atmosphere).toMatchObject({ reduced: true, bounds: model.bounds })
    ;(h.props.WorldPlants.onPick as (id: string) => void)('b'); expect(select).toHaveBeenCalledWith('b', 'world')
  })
  it('publishes ready and the handle only after a frame has rendered', async () => {
    const { ref, onReady } = await mount()
    const canvas = screen.getByTestId('world'); act(() => h.frame())
    expect([canvas.dataset.ready, ref.current, onReady.mock.calls.length]).toEqual(['false', null, 0])
    act(() => h.frame())
    expect([canvas.dataset.ready, onReady.mock.calls[0][0], ref.current!.canvas()]).toEqual(['true', ref.current, gl.domElement])
    await expect(ref.current!.capturePng()).resolves.toBeInstanceOf(Blob)
    act(() => ref.current!.renderFrame(2)) // replay clock hides later plants
    expect((h.props.WorldPlants.plants as unknown[]).length).toBe(1)
  })
  it('captures from the home view without moving the live camera', async () => {
    const { homeCamera } = await mount()
    const before = camera.position.clone(), cam = homeCamera(camera, model, 800, 600)
    expect(camera.position).toEqual(before)
    const dir = cam.getWorldDirection(new Vector3()), t = -cam.position.y / dir.y
    expect(cam.position.clone().addScaledVector(dir, t).toArray().map((v) => Math.round(v * 1e6) / 1e6)).toEqual([2, 0, -1])
  })
})
