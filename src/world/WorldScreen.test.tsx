import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useWorldSession } from './useWorldSession'
import { WorldScreen } from './WorldScreen'

let t = 0
function Harness() {
  const world = useWorldSession({ now: () => t, debug: true, tickMs: 100 })
  return <WorldScreen world={world} debug nav={<nav aria-label="Main" />} />
}
const advance = (ms: number) => act(() => { t += ms; vi.advanceTimersByTime(ms) })
const stats = () => screen.getByRole('list', { name: 'Garden stats' })

beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); t = 1_000_000 })
afterEach(() => { vi.useRealTimers() })

describe('WorldScreen', () => {
  it('lays the HUD over the world: heading, nav, stats with the sample label, and one primary action', () => {
    render(<Harness />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Grow your island')
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument()
    expect(stats()).toHaveTextContent('0 plants')
    expect(stats()).toHaveTextContent('Sample garden')
    expect(screen.getByTestId('world-summary')).toHaveTextContent(/sample/i)
    expect(screen.getAllByRole('button', { name: 'Start focusing' })).toHaveLength(1)
    expect(screen.getByTestId('world-screen')).toHaveAttribute('data-status', 'idle')
  })
  it('plants a live seedling on start, then counts the finished plant from earned sessions only', () => {
    render(<Harness />)
    fireEvent.click(screen.getByRole('radio', { name: /^1 min/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Start focusing' }))
    expect(screen.getByTestId('world-screen')).toHaveAttribute('data-status', 'running')
    expect(screen.getByRole('button', { name: 'Give up' })).toBeInTheDocument()
    expect(stats()).not.toHaveTextContent('Sample garden')
    advance(500)
    expect(screen.getByRole('progressbar', { name: 'Session progress' })).toHaveAttribute('aria-valuenow', '50')
    advance(700)
    expect(screen.getByTestId('world-screen')).toHaveAttribute('data-status', 'done')
    expect(stats()).toHaveTextContent('1 plant')
    expect(stats()).toHaveTextContent('1 min focused')
    expect(stats()).toHaveTextContent('Level 1')
    expect(screen.getByRole('listitem', { name: /^Plant, .* · 1 min$/ })).toHaveAttribute('tabindex', '0')
  })
})
