import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { fixtureSessions } from '../wave2/fixtures'
import { GardenBoard, type ViewportSlotProps } from './GardenBoard'

const now = fixtureSessions[2].finishedAt

/** Stand-in island: one pin button per plant, wired to the shared selection. */
const fakeIsland = ({ sessions, selectedId, onSelect }: ViewportSlotProps) => (
  <div data-testid="fake-island" data-selected={selectedId ?? ''}>
    {sessions.map((s, i) => <button key={s.id} type="button" onClick={() => onSelect(s.id)}>Pin {i + 1}</button>)}
  </div>
)
const log = () => within(screen.getByRole('region', { name: 'Session log' }))
const stat = (label: string) => screen.getByText(label).nextSibling

describe('GardenBoard', () => {
  it('shows the labelled sample garden until the first earned session, then removes it', () => {
    const { rerender } = render(<GardenBoard sessions={[]} now={now} renderViewport={fakeIsland} />)
    expect(screen.getAllByText(/sample plants/).length).toBeGreaterThan(0)
    expect(log().getByText(/Session log \(3\)/)).toBeInTheDocument()
    expect(stat('Sessions')).toHaveTextContent('0')

    rerender(<GardenBoard sessions={[fixtureSessions[0]]} now={now} renderViewport={fakeIsland} />)
    expect(screen.queryByText(/sample plants/)).toBeNull()
    expect(log().getByText(/Session log \(1\)/)).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /^Pin/ })).toHaveLength(1)
  })

  it('shares selection both ways between island and log', () => {
    render(<GardenBoard sessions={fixtureSessions} now={now} renderViewport={fakeIsland} />)
    const island = screen.getByTestId('fake-island')
    fireEvent.click(screen.getByRole('button', { name: 'Pin 2' }))
    expect(island).toHaveAttribute('data-selected', fixtureSessions[1].id)
    expect(log().getAllByRole('button', { pressed: true })).toHaveLength(1)
    expect(log().getAllByRole('button', { pressed: true })[0]).toHaveTextContent(`${fixtureSessions[1].minutes} min`)

    fireEvent.click(log().getByRole('button', { name: new RegExp(`^3 .* ${fixtureSessions[2].minutes} min`) }))
    expect(island).toHaveAttribute('data-selected', fixtureSessions[2].id)
    fireEvent.click(log().getByRole('button', { pressed: true }))
    expect(island).toHaveAttribute('data-selected', '')
  })

  it('counts stats from real sessions only, never samples', () => {
    const minutes = fixtureSessions.reduce((m, s) => m + s.minutes, 0)
    render(<GardenBoard sessions={fixtureSessions} now={now} renderViewport={fakeIsland} />)
    expect(stat('Sessions')).toHaveTextContent(String(fixtureSessions.length))
    expect(stat('Total focus')).toHaveTextContent(`${minutes} min`)
  })

  it('puts the tray under the island and the week grid after the board', () => {
    render(<GardenBoard sessions={[]} now={now} renderViewport={fakeIsland} tray={<button type="button">Start focusing</button>} />)
    const field = screen.getByRole('region', { name: /Plant something/ })
    expect(within(field).getByRole('button', { name: 'Start focusing' })).toBeInTheDocument()
    expect(within(field).getByTestId('fake-island')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Start focusing' })).toHaveLength(1)
    expect(screen.getByRole('heading', { name: /Your week/ })).toBeInTheDocument()
  })
})
