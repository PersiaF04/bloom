import { afterEach, describe, expect, it, vi } from 'vitest'
import { ExportError, canCopyPng, copyPng, downloadPng, renderGardenPng } from './export'

const png = new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' })

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('renderGardenPng', () => {
  it('rasterizes the full scroll size, not the clipped box', async () => {
    const card = document.createElement('div')
    Object.defineProperty(card, 'scrollWidth', { value: 1200 })
    Object.defineProperty(card, 'scrollHeight', { value: 900 })
    const rasterize = vi.fn().mockResolvedValue(png)
    await expect(renderGardenPng(card, rasterize)).resolves.toBe(png)
    expect(rasterize).toHaveBeenCalledWith(card, 1200, 900)
  })

  it.each([null, new Blob(['x'], { type: 'image/jpeg' }), new Blob([], { type: 'image/png' })])('rejects non-PNG output %#', async (out) => {
    await expect(renderGardenPng(document.createElement('div'), async () => out)).rejects.toMatchObject({ reason: 'render' })
  })

  it('wraps rasterizer failures in an ExportError', async () => {
    const err = await renderGardenPng(document.createElement('div'), () => Promise.reject(new Error('taint'))).catch((e) => e)
    expect(err).toBeInstanceOf(ExportError)
    expect(err.message).toContain('taint')
  })
})

describe('downloadPng', () => {
  it('clicks a temporary link and revokes the object URL', () => {
    vi.useFakeTimers()
    const create = vi.fn(() => 'blob:garden')
    const revoke = vi.fn()
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke }))
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.download).toBe('bloom-garden.png')
      expect(this.href).toBe('blob:garden')
    })
    downloadPng(png)
    expect(click).toHaveBeenCalledOnce()
    expect(document.querySelector('a')).toBeNull()
    vi.runAllTimers()
    expect(revoke).toHaveBeenCalledWith('blob:garden')
  })
})

describe('copyPng', () => {
  it('writes a PNG ClipboardItem when supported', async () => {
    const write = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('ClipboardItem', class { constructor(readonly items: Record<string, Blob>) {} })
    vi.stubGlobal('navigator', { clipboard: { write } })
    expect(canCopyPng()).toBe(true)
    await copyPng(png)
    expect(write.mock.calls[0][0][0].items).toEqual({ 'image/png': png })
  })

  it('throws an unsupported ExportError without ClipboardItem', async () => {
    vi.stubGlobal('ClipboardItem', undefined)
    vi.stubGlobal('navigator', { clipboard: { write: vi.fn() } })
    expect(canCopyPng()).toBe(false)
    await expect(copyPng(png)).rejects.toMatchObject({ reason: 'unsupported', message: expect.stringContaining('Download') })
  })
})
