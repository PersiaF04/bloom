import { describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { Button } from './Button'
import { Panel } from './Panel'

function lum(hex: string) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}
const ratio = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

describe('Button', () => {
  it('is a native button defaulting to type=button', () => {
    render(<Button>Go</Button>)
    const b = screen.getByRole('button', { name: 'Go' })
    expect(b.tagName).toBe('BUTTON')
    expect(b).toHaveAttribute('type', 'button')
  })
  it('fires onClick and ignores clicks when disabled', () => {
    const fn = vi.fn()
    const { rerender } = render(<Button onClick={fn}>Go</Button>)
    fireEvent.click(screen.getByRole('button'))
    expect(fn).toHaveBeenCalledTimes(1)
    rerender(<Button onClick={fn} disabled>Go</Button>)
    expect(screen.getByRole('button')).toBeDisabled()
    fireEvent.click(screen.getByRole('button'))
    expect(fn).toHaveBeenCalledTimes(1)
  })
  it('is keyboard focusable, and a disabled one is not', () => {
    const { unmount } = render(<Button>Go</Button>)
    const b = screen.getByRole('button')
    b.focus()
    expect(b).toHaveFocus()
    expect(b).not.toHaveAttribute('tabindex')
    unmount()
    render(<Button disabled>Go</Button>)
    screen.getByRole('button').focus()
    expect(screen.getByRole('button')).not.toHaveFocus()
  })
  it('submits its form on click, as a native submit button', () => {
    const onSubmit = vi.fn((e: { preventDefault: () => void }) => e.preventDefault())
    render(<form onSubmit={onSubmit}><Button type="submit">Save</Button></form>)
    fireEvent.click(screen.getByRole('button'))
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })
})

describe('Panel', () => {
  it('renders a labelled region with children', () => {
    render(<Panel tone="meadow" aria-label="garden">hi</Panel>)
    expect(screen.getByRole('region', { name: 'garden' })).toHaveTextContent('hi')
  })
})

describe('token contrast', () => {
  it('meets WCAG AA for text and focus states', () => {
    expect(ratio('#2b2a26', '#f7f3e8')).toBeGreaterThanOrEqual(4.5)
    expect(ratio('#ffffff', '#1f6f5c')).toBeGreaterThanOrEqual(4.5)
    expect(ratio('#1f6f5c', '#f7f3e8')).toBeGreaterThanOrEqual(3)
    expect(ratio('#1f6f5c', '#dcebd2')).toBeGreaterThanOrEqual(3)
  })
})
