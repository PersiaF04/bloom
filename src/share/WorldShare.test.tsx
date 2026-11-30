import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { WorldShare } from './WorldShare'
import { WorldProvider, type WorldContextValue } from '../world/context'
import type { WorldHandle } from '../world/contracts'
import { worldSessions } from '../world/fixtures'

vi.mock('./composeGarden', () => ({ composeGarden: vi.fn(async (cap: () => Promise<Blob>) => cap()) }))
vi.mock('./export', async (orig) => ({ ...(await orig<object>()), renderGardenPng: vi.fn(async () => new Blob(['2d'], { type: 'image/png' })) }))
const png = new Blob([new Uint8Array([1])], { type: 'image/png' })
const wrap = (handle: WorldHandle | null, ui = <WorldShare sessions={worldSessions(3)} />) =>
  render(<WorldProvider value={{ handle: { current: handle } } as unknown as WorldContextValue}>{ui}</WorldProvider>)

describe('WorldShare', () => {
  it('captures the home view through the world handle', async () => {
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:w'), revokeObjectURL: vi.fn() }))
    const capturePng = vi.fn().mockResolvedValue(png)
    wrap({ capturePng } as unknown as WorldHandle)
    expect(await screen.findByAltText(/preview/i)).toHaveAttribute('src', 'blob:w')
    expect(capturePng).toHaveBeenCalledTimes(1)
  })
  it('shows a retryable error when capture fails', async () => {
    const capturePng = vi.fn().mockRejectedValueOnce(new Error('lost context')).mockResolvedValue(png)
    wrap({ capturePng } as unknown as WorldHandle)
    expect(await screen.findByRole('alert')).toHaveTextContent('lost context')
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument()
  })
  it('falls back to the 2D card export when no world is live and never captures', async () => {
    wrap(null)
    expect(await screen.findByAltText(/preview/i)).toBeInTheDocument()
  })
})

describe('WorldShare time-lapse controls', () => {
  it('records, offers a download, and locks replay while busy', async () => {
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:v'), revokeObjectURL: vi.fn() }))
    const rec = await import('./recordReplay')
    let done!: (r: Awaited<ReturnType<typeof rec.recordReplay>>) => void
    vi.spyOn(rec, 'recordReplay').mockReturnValue(new Promise((r) => { done = r }))
    const busy = vi.fn()
    const capturePng = vi.fn().mockResolvedValue(png)
    const value = { handle: { current: { capturePng } }, replay: {} } as unknown as WorldContextValue
    render(<WorldProvider value={value}><WorldShare sessions={worldSessions(3)} onBusyChange={busy} /></WorldProvider>)
    await screen.findByAltText(/preview/i)
    fireEvent.click(screen.getByTestId('share-record'))
    expect(await screen.findByText(/recording the time-lapse/i)).toBeInTheDocument()
    expect(screen.getByTestId('share-record')).toBeDisabled()
    expect(busy).toHaveBeenLastCalledWith(true)
    done({ kind: 'png', blob: png })
    expect(await screen.findByText(/can't record video/i)).toBeInTheDocument()
    expect(screen.getByTestId('share-download')).toHaveTextContent('Download PNG')
    expect(busy).toHaveBeenLastCalledWith(false)
  })
})
