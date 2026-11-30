import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Session } from '../contracts'
import { demoSessions } from '../garden/samples'
import { Hud } from './Hud'

const now = Date.UTC(2026, 5, 10, 12)
const mk = (id: string, minutes: number): Session => ({ id, task: 't', minutes, finishedAt: now, plant: 'flower' } as unknown as Session)

afterEach(() => vi.useRealTimers())

describe('Hud', () => {
  it('shows stats, level and XP progress', () => {
    render(<Hud sessions={[mk('a', 20)]} now={now} />)
    expect(screen.getByText('Level 2')).toBeInTheDocument()
    expect(screen.getByText('Total focus').nextSibling).toHaveTextContent('20 min')
    expect(screen.getByRole('progressbar', { name: /XP/ })).toHaveAttribute('aria-valuenow', '5')
    expect(screen.getByText(/next: Stepping-stone path/)).toBeInTheDocument()
  })
  it('never toasts on initial load or for sample sessions', () => {
    render(<Hud sessions={[mk('a', 200), ...demoSessions]} now={now} />)
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })
  it('toasts once, naming the unlock, then dedupes on re-render', () => {
    const { rerender } = render(<Hud sessions={[mk('a', 10)]} now={now} />)
    rerender(<Hud sessions={[mk('a', 10), mk('b', 10)]} now={now} />)
    expect(screen.getByRole('status')).toHaveTextContent('Level 2! Unlocked: Tulip')
    rerender(<Hud sessions={[mk('a', 10), mk('b', 10)]} now={now + 1} />)
    expect(screen.getAllByText(/Unlocked/)).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Nice' }))
    expect(screen.queryByText(/Unlocked/)).toBeNull()
  })
  it('names every unlock on a multi-level jump and auto-dismisses', () => {
    vi.useFakeTimers()
    const { rerender } = render(<Hud sessions={[mk('a', 10)]} now={now} />)
    rerender(<Hud sessions={[mk('a', 10), mk('b', 70)]} now={now} />)
    expect(screen.getByRole('status')).toHaveTextContent('Level 4! Unlocked: Tulip, Stepping-stone path and Sunflower')
    act(() => { vi.advanceTimersByTime(6100) })
    expect(screen.queryByText(/Unlocked/)).toBeNull()
  })
  it('suppresses toasts for an import or reset that swaps the history', () => {
    const { rerender } = render(<Hud sessions={[mk('a', 10)]} now={now} />)
    rerender(<Hud sessions={[mk('x', 100), mk('y', 100)]} now={now} />)
    expect(screen.queryByText(/Unlocked/)).toBeNull()
    rerender(<Hud sessions={[mk('x', 100), mk('y', 100), mk('z', 1), mk('w', 1)]} now={now} />)
    expect(screen.queryByText(/Unlocked/)).toBeNull()
  })
})
