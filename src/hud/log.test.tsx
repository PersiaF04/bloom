import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { demoSessions } from '../garden/samples'
import { fixtureSessions } from '../wave2/fixtures'
import { SessionLog, focusLogRow } from './SessionLog'
import { PlantCard, formatPlantDate } from '../world/selection'
import type { WorldPlant } from '../world/contracts'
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

describe('SessionLog plant selection', () => {
  const plant = { id: 'fx-2', kind: 'session', at: fixtureSessions[1].finishedAt, minutes: 25, task: 'Write report',
    spec: {}, slot: { id: 'fx-2', x: 1, z: 2, rotation: 0, week: '2026-11-23' }, growth: { stage: 'young', scale: 1, progress: 0.5 } } as unknown as WorldPlant
  it('shows task, date, length and stage, and closes with Escape', () => {
    const onClose = vi.fn()
    render(<PlantCard plant={plant} onClose={onClose} />)
    const card = screen.getByRole('dialog', { name: /Write report/ })
    expect(card).toHaveFocus()
    expect(card).toHaveTextContent('25 min')
    expect(card).toHaveTextContent('Young plant')
    expect(card).toHaveTextContent(formatPlantDate(plant.at))
    fireEvent.keyDown(card, { key: 'Escape' })
    expect(onClose).toHaveBeenCalled()
  })
  it('expands a collapsed log and scrolls to the externally selected row', () => {
    const scroll = vi.fn()
    Element.prototype.scrollIntoView = scroll
    const { rerender } = render(<SessionLog sessions={fixtureSessions} selectedId={null} onSelect={() => {}} defaultOpen={false} />)
    const toggle = screen.getByRole('button', { name: /Session log/ })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    rerender(<SessionLog sessions={fixtureSessions} selectedId="fx-2" onSelect={() => {}} defaultOpen={false} />)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(scroll).toHaveBeenCalledTimes(1)
    expect(scroll.mock.contexts[0]).toBe(document.querySelector('[data-session-id="fx-2"]'))
  })
  it('selects via keyboard, clears on Escape and restores focus to the row', () => {
    const onSelect = vi.fn()
    render(<SessionLog sessions={fixtureSessions} selectedId="fx-2" onSelect={onSelect} tasks={{ 'fx-2': 'Write report' }} />)
    const row = screen.getByRole('button', { name: /Write report/ })
    row.focus()
    fireEvent.keyDown(row, { key: 'Escape' })
    expect(onSelect).toHaveBeenCalledWith(null)
    document.body.focus()
    focusLogRow('fx-2')
    expect(row).toHaveFocus()
  })
})
