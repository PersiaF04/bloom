import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { generatePlantSpec } from './generate'
import { Plant } from './Plant'
import { Seedling } from './Seedling'

const motionPref = vi.hoisted(() => ({ reduced: false }))
vi.mock('motion/react', async (orig) => ({
  ...(await orig<typeof import('motion/react')>()),
  useReducedMotion: () => motionPref.reduced,
}))

const spec = generatePlantSpec(7, 45, 9)
const count = (c: HTMLElement, part: string) => c.querySelectorAll(`[data-part=${part}]`).length

describe('Seedling art', () => {
  it('renders a sprout with stems but no petals', () => {
    const { container } = render(<Seedling spec={spec} progress={0.4} />)
    expect(container.querySelector('svg')?.dataset.stage).toBe('sprouting')
    expect(count(container, 'stem')).toBe(spec.stems)
    expect(count(container, 'petal')).toBe(0)
  })
  it('renders a mature plant with petals and an accessible label', () => {
    const { container } = render(<Seedling spec={spec} />)
    expect(count(container, 'petal')).toBe(spec.stems * spec.petals)
    expect(screen.getByRole('img', { name: /mature: 45 minute/ })).toBeTruthy()
  })
  it('renders a wilted plant without petals', () => {
    const { container } = render(<Seedling spec={spec} wilted />)
    expect(container.querySelector('svg')?.dataset.stage).toBe('wilted')
    expect(count(container, 'petal')).toBe(0)
  })
  it('is self-contained: no remote references', () => {
    const { container } = render(<Seedling spec={spec} />)
    expect(container.innerHTML).not.toMatch(/https?:\/\/(?!www\.w3\.org)|<image|url\(/)
  })
})

describe('Plant motion', () => {
  it('animates the celebration normally', () => {
    motionPref.reduced = false
    render(<Plant spec={spec} celebrate />)
    expect(screen.getByTestId('plant').dataset.animated).toBe('true')
  })
  it('skips the celebration under reduced motion', () => {
    motionPref.reduced = true
    render(<Plant spec={spec} celebrate />)
    expect(screen.getByTestId('plant').dataset.animated).toBe('false')
    expect(screen.getByRole('img')).toBeTruthy()
  })
})
