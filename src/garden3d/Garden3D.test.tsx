import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PerspectiveCamera, Vector3 } from 'three'
import { fixturePlacements, fixtureSessions } from '../wave2/fixtures'
import type { CaptureFn, IslandProps } from '../wave2/contracts'
import { plant3dSpec } from './spec'
import Garden3D from './Garden3D'
const h = vi.hoisted(() => ({ frame: () => {}, frames: { current: null } as { current: ReadonlyMap<string, { scale: readonly number[] }> | null } }))
const gl = { render: vi.fn(), domElement: { toBlob: (cb: (b: Blob) => void) => cb(new Blob(['png'])) } }
vi.mock('@react-three/fiber', () => ({ useFrame: (cb: () => void) => { h.frame = cb }, useThree: () => ({ gl, scene: {}, size: { width: 800, height: 600 } }) }))
vi.mock('@react-three/drei', () => ({ Html: ({ children }: { children: React.ReactNode }) => children }))
vi.mock('./InstancedPlants', () => ({ InstancedPlants: (p: typeof h) => { h.frames = p.frames; return null } }))
vi.mock('./IslandScene', async (orig) => ({ ...(await orig<object>()), IslandScene: ({ children }: { children: React.ReactNode }) => children }))
const props = (n: number, o: Partial<IslandProps> = {}): IslandProps =>
  ({ plants: [...fixtureSessions, { ...fixtureSessions[0], id: 'fresh' }].slice(0, n).map(plant3dSpec), placements: [...fixturePlacements, { ...fixturePlacements[0], sessionId: 'fresh', x: 2, pin: 4 }], reducedMotion: false, selectedId: null, onSelect: () => {}, ...o })
const growing = (ms: number) => { act(() => vi.advanceTimersByTime(ms)); return [...h.frames.current!].filter(([, f]) => f.scale[1] < 1).map(([id]) => id) }
describe('Garden3D with mocked R3F (proves wiring and lifecycle, not visible WebGL rendering)', () => {
  it('selects a plant from its numbered pin', () => {
    const onSelect = vi.fn()
    render(<Garden3D {...props(3, { onSelect })} />)
    fireEvent.click(screen.getByRole('button', { name: 'Plant 2' }))
    expect(onSelect).toHaveBeenCalledWith('fx-2')
  })
  it('drops in only a newly completed plant, once; stored plants never animate on (re)load', () => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] })
    const { rerender } = render(<Garden3D {...props(3)} />) // a reload: stored plants at mount
    expect(growing(50)).toEqual([])
    rerender(<Garden3D {...props(4)} />)
    expect([growing(300), growing(2000)]).toEqual([['fresh'], []]) // mid-bounce, then settled
    vi.useRealTimers()
  })
  it('publishes capture only after a rendered frame and revokes it on teardown', async () => {
    let capture: CaptureFn | undefined
    const { unmount } = render(<Garden3D {...props(3, { onCaptureReady: (c) => { capture = c } })} />)
    act(() => h.frame())
    expect(capture).toBeUndefined()
    act(() => h.frame())
    await expect(capture!()).resolves.toBeInstanceOf(Blob)
    const cam: PerspectiveCamera = gl.render.mock.calls[0][1] // canonical framing: island rim and every plant, base to top
    for (const p of [...props(4).placements, { x: -4.7, z: 0 }]) for (const y of [0, 2.2]) expect(new Vector3(p.x, y, p.z).project(cam).toArray().slice(0, 2).every((c) => Math.abs(c) < 1)).toBe(true)
    unmount()
    await expect(capture!()).rejects.toThrow('garden closed')
  })
})
