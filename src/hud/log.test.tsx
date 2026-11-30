import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { demoSessions } from '../garden/samples'
import { fixtureSessions } from '../wave2/fixtures'
import { SessionLog } from './SessionLog'
import { StatsBar } from './StatsBar'

const now = fixtureSessions[2].finishedAt

describe('StatsBar', () => {
  it('shows zeros and a sample label when only sample sessions exist', () => {
    render(<StatsBar sessions={demoSessions} now={now} />)
    expect(screen.getByText('Sessions').nextSibling).toHaveTextContent('0')
    expect(screen.getByText(/sample plants/)).toBeInTheDocument()
  })
  it('counts earned sessions only when mixed with samples', () => {
    render(<StatsBar sessions={[...demoSessions, ...fixtureSessions]} now={now} />)
    expect(screen.getByText('Sessions').nextSibling).toHaveTextContent('3')
    expect(screen.getByText('Total focus').nextSibling).toHaveTextContent('90 min')
    expect(screen.queryByText(/sample plants/)).toBeNull()
  })
})

describe('SessionLog', () => {
  it('has a designed empty state', () => {
    render(<SessionLog sessions={[]} selectedId={null} onSelect={() => {}} />)
    expect(screen.getByText(/No sessions yet/)).toBeInTheDocument()
  })
  it('labels sample data', () => {
    render(<SessionLog sessions={demoSessions} selectedId={null} onSelect={() => {}} />)
    expect(screen.getByText(/sample plants/)).toBeInTheDocument()
  })
  it('reports the clicked session and toggles off when reselected', () => {
    const onSelect = vi.fn()
    const { rerender } = render(<SessionLog sessions={fixtureSessions} selectedId={null} onSelect={onSelect} />)
    fireEvent.click(screen.getByRole('button', { name: /2.*25 min/ }))
    expect(onSelect).toHaveBeenLastCalledWith('fx-2')
    rerender(<SessionLog sessions={fixtureSessions} selectedId="fx-2" onSelect={onSelect} />)
    fireEvent.click(screen.getByRole('button', { name: /2.*25 min/ }))
    expect(onSelect).toHaveBeenLastCalledWith(null)
  })
  it('moves focus with arrow keys across rows', () => {
    render(<SessionLog sessions={fixtureSessions} selectedId={null} onSelect={() => {}} />)
    const first = screen.getByRole('button', { name: /1.*15 min/ })
    first.focus()
    fireEvent.keyDown(first, { key: 'ArrowDown' })
    expect(screen.getByRole('button', { name: /2.*25 min/ })).toHaveFocus()
    fireEvent.keyDown(document.activeElement as Element, { key: 'ArrowUp' })
    expect(first).toHaveFocus()
  })
  it('disclosure is a focusable native button that toggles aria-expanded and the panel', () => {
    render(<SessionLog sessions={fixtureSessions} selectedId={null} onSelect={() => {}} defaultOpen={false} />)
    const toggle = screen.getByRole('button', { name: /Session log/ })
    expect(toggle.tagName).toBe('BUTTON')
    toggle.focus()
    expect(toggle).toHaveFocus()
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(document.getElementById(toggle.getAttribute('aria-controls')!)).toHaveAttribute('hidden')
    fireEvent.click(toggle) // Enter/Space on a native button dispatch click
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(document.getElementById(toggle.getAttribute('aria-controls')!)).not.toHaveAttribute('hidden')
  })
})
