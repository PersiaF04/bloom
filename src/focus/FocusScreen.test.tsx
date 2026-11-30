import { describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { FocusScreen } from './FocusScreen'
import type { PlantSpec, TimerState } from '../contracts'

const spec: PlantSpec = { seed: 1, minutes: 25, stems: 2, hue: 200, petals: 5, height: 80 }
const idle: TimerState = { status: 'idle', minutes: 25, startedAt: null, elapsed: 0 }
const running: TimerState = { status: 'running', minutes: 25, startedAt: 0, elapsed: 750000 }

function setup(state = idle, extra = {}) {
  const onStart = vi.fn(), onCancel = vi.fn()
  render(<FocusScreen state={state} onStart={onStart} onCancel={onCancel} spec={spec} {...extra} />)
  return { onStart, onCancel }
}
const giveUp = () => fireEvent.click(screen.getByRole('button', { name: 'Give up' }))
const confirmGiveUp = () => fireEvent.click(screen.getByRole('button', { name: 'Yes, give up', hidden: true }))

describe('FocusScreen', () => {
  it('defaults to 25 and starts with the picked length', () => {
    const { onStart } = setup()
    expect(screen.getByLabelText('25 min')).toBeChecked()
    expect(screen.queryByLabelText(/^1 min/)).toBeNull()
    fireEvent.click(screen.getByLabelText('50 min'))
    fireEvent.click(screen.getByRole('button', { name: 'Start focusing' }))
    expect(onStart).toHaveBeenCalledWith(50)
  })
  it('offers 15 flower, 25 bush and 50 tree packets with one Start button', () => {
    const { onStart } = setup()
    expect(screen.getAllByRole('radio').map((r) => (r as HTMLInputElement).value)).toEqual(['15', '25', '50'])
    for (const plant of ['flower', 'bush', 'tree']) expect(screen.getByText(plant)).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /start/i })).toHaveLength(1)
    fireEvent.click(screen.getByLabelText('15 min'))
    fireEvent.click(screen.getByRole('button', { name: 'Start focusing' }))
    expect(onStart).toHaveBeenCalledWith(15)
  })
  it('offers a 1-minute option only in debug', () => {
    setup(idle, { debug: true })
    expect(screen.getByLabelText(/^1 min \(debug\)/)).toBeInTheDocument()
  })
  it('shows accessible progress and the injected garden', () => {
    setup(running, { garden: <p>sample garden</p> })
    expect(screen.getByRole('status')).toHaveTextContent('12:30 left')
    expect(screen.getByTestId('ring')).toHaveAttribute('stroke-dashoffset')
    expect(screen.getByText('sample garden')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Focus')
  })
  it('give up opens a focused dialog; keep going resumes, confirm cancels', () => {
    const { onCancel } = setup(running)
    const dlg = document.querySelector('dialog')!
    giveUp()
    expect(dlg).toHaveAttribute('open')
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Keep going', hidden: true }))
    fireEvent.click(screen.getByRole('button', { name: 'Keep going', hidden: true }))
    expect(dlg).not.toHaveAttribute('open')
    expect(onCancel).not.toHaveBeenCalled()
    giveUp()
    confirmGiveUp()
    expect(onCancel).toHaveBeenCalledTimes(1)
  })
  it('shows terminal feedback for done and wilted', () => {
    const { unmount } = render(<FocusScreen state={{ ...idle, status: 'done' }} onStart={vi.fn()} onCancel={vi.fn()} spec={spec} />)
    expect(screen.getByRole('status')).toHaveTextContent('Well done')
    unmount()
    const props = { onStart: vi.fn(), onCancel: vi.fn(), spec }
    const { rerender } = render(<FocusScreen state={running} {...props} />)
    giveUp()
    confirmGiveUp()
    rerender(<FocusScreen state={idle} {...props} />)
    expect(screen.getByRole('status')).toHaveTextContent('wilted')
    expect(document.querySelector('[data-stage="wilted"]')).not.toBeNull()
  })
  describe('embedded', () => {
    it('has no main landmark or standalone pot, and shows task input with one primary action', () => {
      const { onStart } = setup(idle, { embedded: true })
      expect(screen.queryByRole('main')).toBeNull()
      expect(document.querySelector('[data-stage]')).toBeNull()
      expect(screen.getAllByRole('button', { name: /start/i })).toHaveLength(1)
      fireEvent.change(screen.getByLabelText('What are you working on?'), { target: { value: 'Write essay' } })
      fireEvent.click(screen.getByRole('button', { name: 'Start focusing' }))
      expect(onStart).toHaveBeenCalledWith(25, 'Write essay')
    })
    it('counts down the real phase duration for debug sessions', () => {
      const dbg: TimerState = { status: 'running', minutes: 1, startedAt: 0, elapsed: 15000 }
      setup(dbg, { embedded: true, durationMs: 60000 })
      expect(screen.getByRole('status')).toHaveTextContent('0:45 left')
      expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '25')
    })
    it('confirms before giving up', () => {
      const { onCancel } = setup(running, { embedded: true })
      giveUp()
      expect(onCancel).not.toHaveBeenCalled()
      confirmGiveUp()
      expect(onCancel).toHaveBeenCalledTimes(1)
    })
  })
})
