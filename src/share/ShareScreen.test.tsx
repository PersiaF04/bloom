import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { ShareScreen } from './ShareScreen'
import type { Session } from '../contracts'

const png = new Blob([new Uint8Array([1])], { type: 'image/png' })
const sessions: Session[] = [{ id: 'a', minutes: 25, startedAt: 1e12, finishedAt: 1e12 + 1e6, seed: 1 }]

afterEach(() => vi.unstubAllGlobals())

function stubUrl() {
  const revoke = vi.fn()
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:p'), revokeObjectURL: revoke }))
  return revoke
}

describe('ShareScreen', () => {
  it('shows loading, then a PNG preview with total focus, and releases the URL', async () => {
    const revoke = stubUrl()
    const { unmount } = render(<ShareScreen sessions={sessions} render={() => Promise.resolve(png)} />)
    expect(screen.getByRole('status')).toHaveTextContent('Rendering')
    expect(await screen.findByAltText(/preview/i)).toHaveAttribute('src', 'blob:p')
    expect(screen.getByText('Total focus: 25 min')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /download/i })).toBeEnabled()
    unmount()
    expect(revoke).toHaveBeenCalledWith('blob:p')
  })

  it('recovers from an export failure with retry', async () => {
    stubUrl()
    const fn = vi.fn().mockRejectedValueOnce(new Error('taint')).mockResolvedValue(png)
    render(<ShareScreen sessions={sessions} render={fn} />)
    expect(await screen.findByRole('alert')).toHaveTextContent('taint')
    expect(screen.getByRole('button', { name: /download/i })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: /try again/i }))
    expect(await screen.findByAltText(/preview/i)).toBeInTheDocument()
  })

  it('reports clipboard-unavailable and labels sample cards', async () => {
    stubUrl()
    vi.stubGlobal('ClipboardItem', undefined)
    render(<ShareScreen sessions={[]} firstRun render={() => Promise.resolve(png)} />)
    await waitFor(() => expect(screen.getByAltText(/preview/i)).toBeInTheDocument())
    expect(screen.getByText(/not available/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /copy/i })).toBeDisabled()
    expect(screen.getByText(/Sample card, no focus time earned/)).toBeInTheDocument()
  })

  it('uses the world capture when given and leaves the 2D render unused', async () => {
    stubUrl()
    const capture = vi.fn().mockResolvedValue(png)
    const render2d = vi.fn()
    render(<ShareScreen sessions={sessions} capture={capture} render={render2d} />)
    await screen.findByRole('alert') // composeGarden rejects the 1-byte fake PNG decode, proving the capture path ran
    expect(capture).toHaveBeenCalled()
    expect(render2d).not.toHaveBeenCalled()
  })
})
