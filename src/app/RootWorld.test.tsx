import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { WorldScreenProps } from '../world/WorldScreen'
import Root from './Root'

const fake = vi.hoisted(() => ({ fail: false }))
vi.mock('../garden3d/policy', async (orig) => ({ ...(await orig<object>()), detectWebgl: () => true }))
vi.mock('../world/WorldScreen', () => ({
  WorldScreen: ({ world, nav }: WorldScreenProps) => {
    if (fake.fail) throw new Error('world chunk broke')
    return <div data-testid="world-screen">{nav}<h1>World</h1>{world.model.sample ? 'sample' : 'earned'}</div>
  },
}))

beforeEach(() => { localStorage.clear(); window.history.replaceState(null, '', '/'); fake.fail = false })
afterEach(() => { cleanup(); vi.restoreAllMocks() })

describe('Root with WebGL', () => {
  it("lazy-loads the world on '/' behind the branded loading state, with the main nav in its HUD", async () => {
    render(<Root />)
    expect(screen.getByRole('status')).toHaveTextContent('Growing your island')
    expect(await screen.findByTestId('world-screen')).toHaveTextContent('sample')
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Focus' })).toBeNull()
  })
  it('keeps /garden on the garden screen', async () => {
    window.history.replaceState(null, '', '/garden')
    render(<Root />)
    expect(screen.getByRole('heading', { name: 'Your garden' })).toBeInTheDocument()
    await act(async () => { screen.getByRole('link', { name: 'Timer' }).click() })
    expect(await screen.findByTestId('world-screen')).toBeInTheDocument()
  })
  it('falls back to the 2D focus screen when the world fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    fake.fail = true
    render(<Root />)
    expect(await screen.findByRole('heading', { name: 'Focus' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start focusing' })).toBeInTheDocument()
  })
})
