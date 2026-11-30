import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SessionLog } from '../hud/SessionLog'
import { fixtureSessions } from '../wave2/fixtures'
import { numberPins, PinButton } from './PlantPins'

const pins = numberPins([...fixtureSessions.map((s) => ({ id: s.id })), { id: 'w1', wilted: true }])

describe('PlantPins', () => {
  it('numbers pins by displayed order with unique labels', () => {
    expect(pins.map((p) => p.label)).toEqual([1, 2, 3, 4])
    const labels = pins.map((p) => `Plant ${p.label}`)
    expect(new Set(labels).size).toBe(labels.length)
  })
  it('matches SessionLog numbering', () => {
    render(<SessionLog sessions={fixtureSessions} selectedId={null} onSelect={() => {}} />)
    const logNums = Array.from(document.querySelectorAll('.hud-pin')).map((e) => e.textContent)
    expect(logNums).toEqual(numberPins(fixtureSessions).map((p) => String(p.label)))
  })
  it('exposes ids and labels, marking wilted attempts accessibly', () => {
    render(<>{pins.map((p) => <PinButton key={p.id} pin={p} selected={false} onSelect={() => {}} />)}</>)
    expect(screen.getByRole('button', { name: 'Plant 2' })).toHaveAttribute('data-id', fixtureSessions[1].id)
    expect(screen.getByRole('button', { name: 'Plant 4, wilted attempt' })).toHaveAttribute('data-pin', '4')
  })
  it('selects with click, Enter-as-click and toggles off; never takes focus on pointer down', () => {
    const onSelect = vi.fn()
    const { rerender } = render(<PinButton pin={pins[1]} selected={false} onSelect={onSelect} />)
    const b = screen.getByRole('button', { name: 'Plant 2' })
    expect(fireEvent.mouseDown(b)).toBe(false) // default prevented, so focus stays put
    fireEvent.click(b)
    expect(onSelect).toHaveBeenLastCalledWith(pins[1].id)
    rerender(<PinButton pin={pins[1]} selected onSelect={onSelect} />)
    expect(b).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(b)
    expect(onSelect).toHaveBeenLastCalledWith(null)
  })
  it('is keyboard focusable and reflects log selection without grabbing focus', () => {
    render(<PinButton pin={pins[0]} selected onSelect={() => {}} />)
    const b = screen.getByRole('button', { name: 'Plant 1' })
    expect(b).toHaveAttribute('aria-pressed', 'true')
    expect(b).not.toHaveFocus()
    b.focus()
    expect(b).toHaveFocus()
  })
})
