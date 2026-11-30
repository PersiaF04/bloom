import { describe, expect, it, vi } from 'vitest'
import { MAX_IMAGE_BYTES, SAMPLE_LABEL, composeGarden, formatFocus, type ComposeDeps } from './composeGarden'

const png = new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' })
const sessions = [
  { id: 'a', minutes: 25, startedAt: 0, finishedAt: 1, seed: 1 },
  { id: 'b', minutes: 50, startedAt: 2, finishedAt: 3, seed: 2 },
]

function setup(out: Blob | null = png) {
  const ctx = { fillStyle: '', font: '', fillRect: vi.fn(), drawImage: vi.fn(), fillText: vi.fn() }
  const canvas = { width: 0, height: 0, getContext: () => ctx, toBlob: (cb: (b: Blob | null) => void) => cb(out) }
  const deps: ComposeDeps = {
    decode: vi.fn().mockResolvedValue({ width: 800, height: 600 }),
    createCanvas: vi.fn((w: number, h: number) => Object.assign(canvas, { width: w, height: h }) as unknown as HTMLCanvasElement),
  }
  return { ctx, deps }
}

describe('composeGarden', () => {
  it('places the image at the origin with a footer bar below it', async () => {
    const { ctx, deps } = setup()
    await expect(composeGarden(async () => png, { sessions, sample: false }, deps)).resolves.toBe(png)
    expect(deps.createCanvas).toHaveBeenCalledWith(800, 696)
    expect(ctx.drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0)
  })

  it('writes total focus time for earned sessions', async () => {
    const { ctx, deps } = setup()
    await composeGarden(async () => png, { sessions, sample: false }, deps)
    expect(ctx.fillText).toHaveBeenCalledWith('Total focus: 1h 15m', 24, 658)
    expect(formatFocus(25)).toBe('25m')
  })

  it('labels sample gardens and shows no focus time', async () => {
    const { ctx, deps } = setup()
    await composeGarden(async () => png, { sessions, sample: true }, deps)
    expect(ctx.fillText).toHaveBeenCalledWith(SAMPLE_LABEL, 24, 658)
    expect(ctx.fillText).toHaveBeenCalledTimes(1)
  })

  it.each([
    new Blob(['x'], { type: 'image/jpeg' }),
    new Blob([], { type: 'image/png' }),
    { type: 'image/png', size: MAX_IMAGE_BYTES + 1 } as Blob,
  ])('rejects invalid images %#', async (bad) => {
    const { deps } = setup()
    await expect(composeGarden(async () => bad, { sessions, sample: false }, deps)).rejects.toMatchObject({ reason: 'render' })
    expect(deps.decode).not.toHaveBeenCalled()
  })

  it('propagates capture rejection and decode failure', async () => {
    const { deps } = setup()
    await expect(composeGarden(() => Promise.reject(new Error('lost context')), { sessions, sample: false }, deps)).rejects.toThrow(/lost context/)
    deps.decode = vi.fn().mockRejectedValue(new Error('bad'))
    await expect(composeGarden(async () => png, { sessions, sample: false }, deps)).rejects.toMatchObject({ reason: 'render' })
  })

  it('rejects when the composed canvas yields no PNG', async () => {
    const { deps } = setup(null)
    await expect(composeGarden(async () => png, { sessions, sample: false }, deps)).rejects.toMatchObject({ reason: 'render' })
  })
})
