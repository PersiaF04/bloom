import { describe, expect, it, vi } from 'vitest'
import { blobUrl, pickMime, recordReplay } from './recordReplay'
import type { ReplayState, WorldHandle } from '../world/contracts'

function setup(opts: { supported?: string[]; data?: number; noCapture?: boolean } = {}) {
  const track = { stop: vi.fn() }
  const canvas = { captureStream: vi.fn(() => ({ getTracks: () => [track] })) } as unknown as HTMLCanvasElement
  if (opts.noCapture) (canvas as { captureStream?: unknown }).captureStream = undefined
  const world = {
    canvas: () => canvas, capturePng: vi.fn(async () => new Blob(['png'])), renderFrame: vi.fn(),
    home: vi.fn(), focus: vi.fn(), target: () => ({ x: 3, z: 4, zoom: 2 }),
  } as unknown as WorldHandle
  let st: ReplayState = { active: false, playing: false, clock: 0, start: 100, end: 200 }
  const controls = {
    play: vi.fn(() => { st = { ...st, playing: true } }), pause: vi.fn(() => { st = { ...st, playing: false } }),
    seek: vi.fn((c: number) => { st = { ...st, active: true, clock: c } }), exit: vi.fn(() => { st = { ...st, active: false } }),
  }
  class Rec {
    static isTypeSupported = (m: string) => (opts.supported ?? ['video/webm']).includes(m)
    state = 'inactive'
    ondataavailable: ((e: { data: Blob }) => void) | null = null
    onstop: (() => void) | null = null
    start() { this.state = 'recording' }
    stop() { this.state = 'inactive'; this.ondataavailable?.({ data: new Blob(opts.data === 0 ? [] : ['x']) }); this.onstop?.() }
  }
  let t = 0
  const raf = (cb: (n: number) => void) => { t += 250; setTimeout(() => cb(t), 0); return 1 }
  return { world, controls, track, canvas, base: {
    world, replay: { state: () => st, controls }, durationMs: 1000,
    recorderCtor: Rec as unknown as typeof MediaRecorder, raf, now: () => t } }
}

describe('recordReplay', () => {
  it('negotiates the first supported MIME', () => {
    expect(pickMime({ isTypeSupported: (m) => m === 'video/webm;codecs=vp8' })).toBe('video/webm;codecs=vp8')
    expect(pickMime({ isTypeSupported: () => false })).toBeNull()
    expect(pickMime(undefined)).toBeNull()
  })

  it('records a nonempty webm from home view and restores state, stops tracks', async () => {
    const s = setup()
    const r = await recordReplay(s.base)
    expect(r.kind).toBe('webm')
    if (r.kind === 'webm') { expect(r.blob.size).toBeGreaterThan(0); expect(r.mime).toBe('video/webm') }
    expect(s.world.home).toHaveBeenCalled()
    expect(s.world.renderFrame).toHaveBeenCalledWith(expect.any(Number))
    expect(s.track.stop).toHaveBeenCalled()
    expect(s.controls.exit).toHaveBeenCalled()
    expect(s.world.focus).toHaveBeenCalledWith(3, 4, 2)
  })

  it('cancels, still cleaning up', async () => {
    const s = setup()
    const ac = new AbortController()
    ac.abort()
    const r = await recordReplay({ ...s.base, signal: ac.signal })
    expect(r.kind).toBe('cancelled')
    expect(s.track.stop).toHaveBeenCalled()
    expect(s.world.focus).toHaveBeenCalledWith(3, 4, 2)
  })

  it('falls back to PNG when MediaRecorder or captureStream is missing', async () => {
    const a = setup()
    expect((await recordReplay({ ...a.base, recorderCtor: undefined })).kind).toBe('png')
    const b = setup({ noCapture: true })
    expect((await recordReplay(b.base)).kind).toBe('png')
    const c = setup({ supported: [] })
    expect((await recordReplay(c.base)).kind).toBe('png')
  })

  it('falls back to PNG and cleans up on empty or failed recording', async () => {
    const s = setup({ data: 0 })
    expect((await recordReplay(s.base)).kind).toBe('png')
    expect(s.track.stop).toHaveBeenCalled()
    const f = setup()
    f.world.home = vi.fn(() => { throw new Error('boom') })
    expect((await recordReplay(f.base)).kind).toBe('png')
    expect(f.controls.exit).toHaveBeenCalled()
  })

  it('restores an active playing replay and revokes URLs', async () => {
    const s = setup()
    s.controls.seek(150); s.controls.play()
    await recordReplay(s.base)
    expect(s.controls.seek).toHaveBeenLastCalledWith(150)
    expect(s.controls.play).toHaveBeenCalledTimes(2)
    URL.createObjectURL = vi.fn(() => 'blob:x'); URL.revokeObjectURL = vi.fn()
    const u = blobUrl(new Blob(['a'])); u.revoke()
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:x')
  })
})
