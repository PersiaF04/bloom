import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Session } from '../contracts'
import { demoSessions } from '../garden/samples'
import type { AbandonedAttempt } from '../wave2/contracts'
import { WeekGrid } from './WeekGrid'
import { bandOf, buildWeek, weekStart } from './week'
const at = (d: number, h: number, mi = 0) => new Date(2026, 10, d, h, mi).getTime()
const ses = (id: string, start: number, minutes = 25): Session => ({ id, minutes, startedAt: start, finishedAt: start + minutes * 6e4, seed: 1 })
const ab = (id: string, start: number): AbandonedAttempt => ({ id, plannedMinutes: 50, startedAt: start, abandonedAt: start + 6e4, seed: 2 })
const NOW = at(25, 12) // Wednesday
describe('week boundaries', () => {
  it('starts on Monday 00:00 local and spans 7 days', () => {
    expect(weekStart(at(29, 23, 59))).toBe(at(23, 0)) // Sunday belongs to the week of Mon 23
    expect(weekStart(at(30, 0))).toBe(at(30, 0))
    const w = buildWeek([ses('a', at(30, 0)), ses('b', at(29, 23, 59))], [], NOW)
    expect(w.days).toHaveLength(7)
    expect(w.earnedMinutes).toBe(25) // only the Sunday one is in this week
  })
  it('splits bands at 5, 11, 17 and 22', () => {
    expect([4, 5, 10, 11, 16, 17, 21, 22].map((h) => bandOf(at(25, h)))).toEqual(
      ['Night', 'Morning', 'Morning', 'Afternoon', 'Afternoon', 'Evening', 'Evening', 'Night'])
  })
})
describe('earned totals', () => {
  it('puts several sessions in one cell and excludes attempts from minutes', () => {
    const w = buildWeek([ses('a', at(25, 9), 25), ses('b', at(25, 10), 50)], [ab('x', at(25, 9, 30))], NOW)
    const cell = w.cells.find((c) => c.day === at(25, 0) && c.band === 'Morning')!
    expect(cell.done).toHaveLength(2)
    expect(cell.abandoned).toHaveLength(1)
    expect(w.earnedMinutes).toBe(75)
    expect(w.abandonedCount).toBe(1)
  })
})
describe('WeekGrid', () => {
  it('has a designed empty state with no invented totals', () => {
    render(<WeekGrid sessions={[]} now={NOW} />)
    expect(screen.getByText(/Nothing this week yet/)).toBeInTheDocument()
  })
  it('labels sample data and shows no earned total', () => {
    render(<WeekGrid sessions={demoSessions} now={demoSessions[0].startedAt} />)
    expect(screen.getByText(/Demo garden/)).toBeInTheDocument()
    expect(screen.queryByText(/min earned/)).toBeNull()
  })
  it('renders a populated grid with accessible cell labels', () => {
    render(<WeekGrid sessions={[ses('a', at(25, 9)), ses('b', at(25, 10), 50)]} abandoned={[ab('x', at(25, 9, 30))]} now={NOW} />)
    expect(screen.getByText(/75 min earned this week/)).toBeInTheDocument()
    expect(screen.getByText(/1 abandoned, not counted/)).toBeInTheDocument()
    expect(screen.getByLabelText(/Morning, .*: 2 finished, 75 min; 1 abandoned/)).toBeInTheDocument()
  })
})
