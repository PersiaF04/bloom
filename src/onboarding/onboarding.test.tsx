import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { CoachMark, ReplayTourButton, useTour } from './CoachMark'
import { TOUR_STEPS, clampStep, earnedOnly, isTourDismissed, showSample } from './tour'
import { TOUR_KEY } from '../world/contracts'
import type { Session } from '../contracts'

const s = (id: string): Session => ({ id, minutes: 25, startedAt: 1, finishedAt: 2, seed: 1 })

function Harness() {
  const tour = useTour()
  return <><ReplayTourButton onClick={tour.replay} /><CoachMark tour={tour} /></>
}

beforeEach(() => localStorage.clear())

describe('tour logic', () => {
  it('clamps step navigation to three steps', () => {
    expect(TOUR_STEPS).toHaveLength(3)
    expect(clampStep(0, -1)).toBe(0)
    expect(clampStep(1, 1)).toBe(2)
    expect(clampStep(2, 1)).toBe(2)
  })
  it('shows the sample only until a first real session exists or runs', () => {
    expect(showSample([], false)).toBe(true)
    expect(showSample([], true)).toBe(false)
    expect(showSample([s('a')], false)).toBe(false)
  })
  it('excludes sample sessions from earned data', () => {
    expect(earnedOnly([s('sample-1'), s('a')]).map((x) => x.id)).toEqual(['a'])
  })
})

describe('CoachMark', () => {
  it('walks the steps and persists dismissal', () => {
    render(<Harness />)
    expect(screen.getByText('Start a session')).toBeInTheDocument()
    fireEvent.click(screen.getByText('Next'))
    expect(screen.getByText('Watch it grow')).toBeInTheDocument()
    fireEvent.click(screen.getByText('Next'))
    fireEvent.click(screen.getByText('Done'))
    expect(screen.queryByTestId('coach-mark')).toBeNull()
    expect(localStorage.getItem(TOUR_KEY)).toBe('1')
    expect(isTourDismissed()).toBe(true)
  })
  it('stays closed once dismissed and replays with focus restored', () => {
    localStorage.setItem(TOUR_KEY, '1')
    render(<Harness />)
    expect(screen.queryByTestId('coach-mark')).toBeNull()
    const btn = screen.getByText('Replay tour')
    btn.focus()
    fireEvent.click(btn)
    expect(screen.getByTestId('coach-mark')).toHaveFocus()
    expect(localStorage.getItem(TOUR_KEY)).toBeNull()
    fireEvent.keyDown(screen.getByTestId('coach-mark'), { key: 'Escape' })
    expect(btn).toHaveFocus()
    expect(localStorage.getItem(TOUR_KEY)).toBe('1')
  })
})
