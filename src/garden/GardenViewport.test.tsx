import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fixtureAbandoned, fixtureSessions } from '../wave2/fixtures'
import type { IslandProps } from '../wave2/contracts'
import { PREFERENCES_KEY, type WorldModel } from '../world/contracts'
import { GardenViewport } from './GardenViewport'

const Ok = (p: IslandProps) => <div data-testid="fake-3d">{p.plants.length} plants</div>
const Boom = (): never => { throw new Error('renderer exploded') }
const mode = (m: '2d' | '3d', setPreferred = vi.fn()) => ({ mode: m, message: null, setPreferred })

describe('GardenViewport', () => {
  it('loads the injected renderer behind a loading state when 3D is allowed', async () => {
    render(<GardenViewport sessions={fixtureSessions} mode={mode('3d')} loadRenderer={async () => ({ default: Ok })} />)
    expect(screen.getByText(/Growing your 3D garden/).getAttribute('aria-busy')).toBe('true')
    expect(screen.queryByRole('status')).toBeNull() // never competes with the timer's live region
    expect(await screen.findByTestId('fake-3d')).toBeTruthy()
  })
  it('does not load 3D and explains why when the mode is 2D', () => {
    const load = vi.fn()
    render(<GardenViewport sessions={fixtureSessions} mode={{ ...mode('2d'), message: 'Showing the 2D garden, as you chose.' }} loadRenderer={load} />)
    expect(load).not.toHaveBeenCalled()
    expect(screen.getByText(/as you chose/)).toBeTruthy()
    expect(screen.getAllByRole('listitem').length).toBe(fixtureSessions.length)
  })
  it('remembers the toggle choice', () => {
    const set = vi.fn()
    render(<GardenViewport sessions={fixtureSessions} mode={mode('2d', set)} />)
    fireEvent.click(screen.getByRole('button', { name: '3D' }))
    expect(set).toHaveBeenCalledWith('3d')
  })
  it('falls back to 2D when the renderer throws', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<GardenViewport sessions={fixtureSessions} mode={mode('3d')} loadRenderer={async () => ({ default: Boom })} />)
    expect(await screen.findByText(/could not start/)).toBeTruthy()
    expect(screen.getAllByRole('listitem').length).toBe(fixtureSessions.length)
  })
  it('falls back to 2D when the import fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<GardenViewport sessions={fixtureSessions} mode={mode('3d')} loadRenderer={() => Promise.reject(new Error('chunk 404'))} />)
    expect(await screen.findByText(/could not start/)).toBeTruthy()
  })
  it('falls back to 2D on WebGL context loss', async () => {
    render(<GardenViewport sessions={fixtureSessions} mode={mode('3d')} loadRenderer={async () => ({ default: Ok })} />)
    const el = await screen.findByTestId('fake-3d')
    el.dispatchEvent(new Event('webglcontextlost'))
    await waitFor(() => expect(screen.getByText(/could not start/)).toBeTruthy())
  })
  it('lists abandoned stems separately from plants', () => {
    render(<GardenViewport sessions={fixtureSessions} abandoned={[fixtureAbandoned]} mode={mode('2d')} />)
    expect(screen.getByText('Abandoned stems')).toBeTruthy()
    expect(screen.getAllByRole('listitem').length).toBe(fixtureSessions.length + 1)
  })
  describe('world mode', () => {
    const world = { summary: '3 plants across 1 week.' } as unknown as WorldModel
    const World = (p: { reducedMotion?: boolean }) => <div data-testid="fake-world">{String(p.reducedMotion)}</div>
    afterEach(() => { localStorage.clear(); vi.unstubAllGlobals() })
    it('lazy-loads the world canvas behind the loading state and shows the summary', async () => {
      const load = vi.fn(async () => ({ default: World }))
      render(<GardenViewport sessions={fixtureSessions} world={world} mode={mode('3d')} loadWorld={load} />)
      expect(screen.getByText(/Growing your 3D garden/).getAttribute('aria-busy')).toBe('true')
      expect(screen.queryByRole('status')).toBeNull() // never competes with the timer's live region
      expect(await screen.findByTestId('fake-world')).toBeTruthy()
      expect(screen.getByTestId('world-summary').textContent).toMatch(/3 plants/)
    })
    it('does not load the world canvas in 2D', () => {
      const load = vi.fn()
      render(<GardenViewport sessions={fixtureSessions} world={world} mode={mode('2d')} loadWorld={load} />)
      expect(load).not.toHaveBeenCalled()
    })
    it('passes the reduced-motion preference through', async () => {
      localStorage.setItem(PREFERENCES_KEY, JSON.stringify({ sound: false, motion: 'reduced' }))
      render(<GardenViewport sessions={fixtureSessions} world={world} mode={mode('3d')} loadWorld={async () => ({ default: World })} />)
      expect((await screen.findByTestId('fake-world')).textContent).toBe('true')
    })
    it('falls back to 2D when the world canvas fails', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      render(<GardenViewport sessions={fixtureSessions} world={world} mode={mode('3d')} loadWorld={() => Promise.reject(new Error('webgl'))} />)
      expect(await screen.findByText(/could not start/)).toBeTruthy()
      expect(screen.getByTestId('world-summary')).toBeTruthy()
    })
  })
})
