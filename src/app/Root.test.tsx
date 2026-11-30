import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Root from './Root'

const go = (url: string) => window.history.replaceState(null, '', url)
const click = (name: string | RegExp, role: 'link' | 'button') =>
  act(async () => { screen.getByRole(role, { name }).click() })

beforeEach(() => localStorage.clear())
afterEach(() => { cleanup(); vi.restoreAllMocks() })

describe('Root', () => {
  it('routes /, /garden, /share with back navigation and keeps the query', async () => {
    go('/?debug=1')
    render(<Root />)
    expect(screen.getByRole('heading', { name: 'Focus' })).toBeInTheDocument()
    await click('Garden', 'link')
    expect(window.location.pathname + window.location.search).toBe('/garden?debug=1')
    expect(screen.getByRole('heading', { name: 'Your garden' })).toBeInTheDocument()
    expect(screen.getByRole('note')).toHaveTextContent(/demo garden/i)
    await click(/share/i, 'button')
    expect(window.location.pathname).toBe('/share')
    await act(async () => { window.history.back() })
    await vi.waitFor(() => expect(screen.getByRole('heading', { name: 'Your garden' })).toBeInTheDocument())
  })

  it('shows a 404 for unknown routes and recovers', async () => {
    go('/nope')
    render(<Root />)
    expect(screen.getByRole('alert')).toHaveTextContent(/page not found/i)
    await click(/back to timer/i, 'button')
    expect(window.location.pathname).toBe('/')
    expect(screen.getByRole('heading', { name: 'Focus' })).toBeInTheDocument()
  })

  it('shows a storage error for corrupt data and retries', async () => {
    go('/')
    localStorage.setItem('bloom:sessions', '{nope')
    render(<Root />)
    expect(screen.getByRole('alert')).toHaveTextContent(/could not be loaded/i)
    localStorage.clear()
    await click(/try again/i, 'button')
    expect(screen.getByRole('heading', { name: 'Focus' })).toBeInTheDocument()
  })

  it('shows a storage error when storage is unavailable', () => {
    go('/')
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    render(<Root />)
    expect(screen.getByRole('alert')).toHaveTextContent(/could not be loaded/i)
  })
})
