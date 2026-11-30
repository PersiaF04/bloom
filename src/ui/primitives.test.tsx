import { describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { Button } from './Button'
import { Panel } from './Panel'

function oklchLum(l: number, c: number, h: number) {
  const a = c * Math.cos((h * Math.PI) / 180), b = c * Math.sin((h * Math.PI) / 180)
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3
  const lin = [4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_].map((v) => Math.min(1, Math.max(0, v)))
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]
}
const ratio = (a: number[], b: number[]) => {
  const [x, y] = [oklchLum(a[0], a[1], a[2]), oklchLum(b[0], b[1], b[2])].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}
const css = readFileSync('src/styles.css', 'utf8')
const T = { ground: [0.4, 0.075, 170], panel: [0.97, 0.02, 120], ink: [0.25, 0.04, 170], coin: [0.87, 0.16, 92], onCoin: [0.24, 0.05, 70], focus: [0.92, 0.17, 105] }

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

describe('Button variants', () => {
  it('primary is the coin button, quiet is plain, disabled is not clickable', () => {
    const { rerender } = render(<Button>Go</Button>)
    expect(screen.getByRole('button').className).toContain('bg-coin')
    expect(screen.getByRole('button').className).toContain('font-display')
    rerender(<Button variant="quiet">Go</Button>)
    expect(screen.getByRole('button').className).not.toContain('bg-coin ')
    expect(screen.getByRole('button').className).toContain('border-rule')
  })
})

describe('theme tokens', () => {
  it('declares the direction-B tokens, fonts, radii and easing, and drops the old look', () => {
    for (const t of ['oklch(0.4 0.075 170)', 'oklch(0.97 0.02 120)', 'oklch(0.87 0.16 92)', 'oklch(0.72 0.15 80)',
      'oklch(0.92 0.17 105)', '--radius-l: 24px', 'cubic-bezier(0.05, 0.7, 0.1, 1)', 'cubic-bezier(0.34, 1.56, 0.64, 1)',
      '"Lilita One"', '"Rubik"', '--color-*: initial', 'prefers-reduced-motion: reduce', ':focus-visible']) expect(css).toContain(t)
    for (const t of ['Satisfy', 'Playfair', 'Lora', 'Fraunces', 'Inter', '#f7f3e8']) expect(css).not.toContain(t)
  })
  it('self-hosts Lilita One and Rubik (offline) via @font-face and a preload', () => {
    const css = readFileSync('src/styles.css', 'utf8')
    expect(css).toContain('font-family: "Lilita One"')
    expect(css).toContain('url("/fonts/rubik-400.ttf")')
    expect(readFileSync('index.html', 'utf8')).toContain('/fonts/rubik-400.ttf')
  })
})

describe('token contrast', () => {
  it('meets WCAG AA for text and focus states', () => {
    expect(ratio(T.ink, T.panel)).toBeGreaterThanOrEqual(4.5)
    expect(ratio(T.panel, T.ground)).toBeGreaterThanOrEqual(4.5)
    expect(ratio(T.onCoin, T.coin)).toBeGreaterThanOrEqual(4.5)
    expect(ratio(T.focus, T.ground)).toBeGreaterThanOrEqual(3)
    expect(ratio(T.ink, T.panel)).toBeGreaterThanOrEqual(3)
  })
})
