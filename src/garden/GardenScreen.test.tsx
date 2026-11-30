import { describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { GardenScreen } from './GardenScreen'
import { DEMO_LABEL } from './samples'
import { sessions } from '../test/fixtures'

const now = sessions[2].finishedAt

describe('GardenScreen', () => {
  it('earned empty state explains how to grow the first plant', () => {
    render(<GardenScreen sessions={[]} now={now} onShare={() => {}} />)
    expect(screen.getByText(/first plant will grow here/)).toBeInTheDocument()
    expect(screen.queryByText(DEMO_LABEL)).toBeNull()
    expect(screen.queryAllByTestId('plant')).toHaveLength(0)
  })

  it('first-run demo labels plants and shows zero earned stats', () => {
    render(<GardenScreen sessions={[]} firstRun now={now} onShare={() => {}} />)
    expect(screen.getByText(DEMO_LABEL)).toBeInTheDocument()
    expect(screen.getAllByTestId('plant')).toHaveLength(3)
    expect(screen.getByText('Sessions').nextSibling).toHaveTextContent('0')
    expect(screen.getByText('Total focus').nextSibling).toHaveTextContent('0 min')
  })

  it('earned garden shows stats, focusable metadata and fires share', () => {
    const onShare = vi.fn()
    render(<GardenScreen sessions={sessions} firstRun now={now} onShare={onShare} />)
    expect(screen.queryByText(DEMO_LABEL)).toBeNull()
    expect(screen.getAllByTestId('plant')).toHaveLength(3)
    expect(screen.getByText('Sessions').nextSibling).toHaveTextContent('3')
    expect(screen.getByText('Total focus').nextSibling).toHaveTextContent('90 min')
    expect(screen.getByText('Current streak').nextSibling).toHaveTextContent(/[1-3] days?/)
    const first = screen.getAllByRole('listitem')[0]
    expect(first).toHaveAttribute('tabindex', '0')
    expect(first).toHaveAttribute('aria-label', expect.stringContaining('25 min'))
    fireEvent.click(screen.getByRole('button', { name: 'Share my garden' }))
    expect(onShare).toHaveBeenCalledTimes(1)
  })
})
