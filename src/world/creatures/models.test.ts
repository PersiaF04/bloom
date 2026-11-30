import { describe, expect, it } from 'vitest'
import { CRITTERS } from './brain'
import { creatureGeometry } from './models'

describe('creature models', () => {
  it.each(['bee', 'butterfly', 'bird', ...CRITTERS] as const)('%s is one vertex-coloured mesh of several primitives', (kind) => {
    const g = creatureGeometry(kind)
    expect(g.getAttribute('color').count).toBe(g.getAttribute('position').count)
    expect(g.getAttribute('position').count).toBeGreaterThan(200)
  })
})
