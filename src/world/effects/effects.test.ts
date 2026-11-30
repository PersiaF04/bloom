import { describe, expect, it } from 'vitest'
import type { ActiveFocus, WorldPlant } from '../contracts'
import { createTransitionTracker } from './transitions'
import { BURST_MS, HALO_MS, burstAlive, burstOpacity, effectPose, haloLook, makeBurst, particlePos } from './particles'

const slot = { id: 's', x: 1, z: 2, rotation: 0, week: '2026-11-30' }
const plant = (id: string, kind: WorldPlant['kind']): WorldPlant => ({ id, kind, slot, at: 0, minutes: 25, task: '', spec: {} as WorldPlant['spec'], growth: { stage: 'mature', scale: 1, progress: 1 } })
const active = (id: string): ActiveFocus => ({ id, status: 'running', startedAt: 0, durationMs: 1, progress: 0, slot, task: '' })

describe('transition tracker', () => {
  it('is silent on hydration of history', () => {
    const t = createTransitionTracker()
    expect(t.update({ plants: [plant('a', 'session'), plant('b', 'attempt')], active: active('c') }, 'a')).toEqual([])
    expect(t.update({ plants: [plant('a', 'session'), plant('b', 'attempt')], active: active('c') }, 'a')).toEqual([])
  })
  it('fires drop, then bloom once, never twice', () => {
    const t = createTransitionTracker()
    t.update({ plants: [], active: null }, null)
    expect(t.update({ plants: [], active: active('n') }, null).map((e) => e.type)).toEqual(['drop'])
    expect(t.update({ plants: [], active: active('n') }, null)).toEqual([])
    const done = { plants: [plant('n', 'session')], active: null }
    expect(t.update(done, null).map((e) => e.type)).toEqual(['bloom'])
    expect(t.update(done, null)).toEqual([])
  })
  it('wilts on give-up and bounces on a new selection only', () => {
    const t = createTransitionTracker()
    const base = [plant('a', 'session')]
    t.update({ plants: base, active: null }, null)
    expect(t.update({ plants: [...base, plant('w', 'attempt')], active: null }, null).map((e) => e.type)).toEqual(['wilt'])
    expect(t.update({ plants: base, active: null }, 'a').map((e) => e.type)).toEqual(['bounce'])
    expect(t.update({ plants: base, active: null }, 'a')).toEqual([])
  })
})

describe('particles', () => {
  it('are deterministic and live exactly BURST_MS', () => {
    expect(makeBurst('x')).toEqual(makeBurst('x'))
    expect(burstAlive(0)).toBe(true)
    expect(burstAlive(BURST_MS - 1)).toBe(true)
    expect(burstAlive(BURST_MS)).toBe(false)
    expect(burstOpacity(BURST_MS)).toBe(0)
  })
  it('stay above ground and move outward', () => {
    const [x, y, z] = particlePos(makeBurst('x')[0], 300)
    expect(y).toBeGreaterThanOrEqual(0)
    expect(Math.hypot(x, z)).toBeGreaterThan(0)
  })
})

describe('reduced motion', () => {
  it('freezes scale and offset, fading only', () => {
    for (const type of ['drop', 'bloom', 'wilt', 'bounce'] as const) {
      expect(effectPose(type, 0.4, true)).toEqual({ scale: [1, 1, 1], y: 0, opacity: 0.4 })
    }
    expect(effectPose('bloom', 0.3, false).scale).not.toEqual([1, 1, 1])
  })
})
describe('new-plant halo', () => {
  it('marks the new plant for a few seconds, pulsing, then fades out', () => {
    expect(haloLook(-1, false)).toBeNull(); expect(haloLook(HALO_MS, false)).toBeNull()
    expect(haloLook(100, false)!.opacity).toBeGreaterThan(0.8)
    expect(haloLook(HALO_MS - 300, false)!.opacity).toBeLessThan(0.2)
    expect(new Set([0, 300, 600].map((t) => haloLook(t, false)!.scale)).size).toBe(3)
  })
  it('stays still under reduced motion but still shows', () => {
    for (const t of [0, 300, 600]) expect(haloLook(t, true)).toMatchObject({ scale: 1 })
    expect(haloLook(1000, true)!.opacity).toBeGreaterThan(0.8)
  })
})
