import { describe, expect, it } from 'vitest'
import { hudInsets } from './useHudInsets'

const r = (top: number, bottom: number, left = 0, right = 800) => ({ top, bottom, left, right }) as DOMRect

describe('hudInsets', () => {
  it('is zero when the HUD sits in its own rows', () => {
    expect(hudInsets(r(100, 700), { top: r(0, 100), bottom: r(700, 800) })).toEqual({ top: 0, bottom: 0 })
  })
  it('counts the pixels of the bar and tray that cover the stage', () => {
    expect(hudInsets(r(0, 800), { top: r(0, 96), bottom: r(667, 900) })).toEqual({ top: 96, bottom: 133 })
  })
  it('never exceeds the stage and ignores missing elements', () => {
    expect(hudInsets(r(0, 100), { top: r(0, 500) })).toEqual({ top: 100, bottom: 0 })
  })
  it('ignores a tray that sits beside the stage, not over it (desktop board layout)', () => {
    expect(hudInsets(r(127, 700, 0, 800), { top: r(0, 100), bottom: r(127, 400, 850, 1250) })).toEqual({ top: 0, bottom: 0 })
  })
  it('narrows the band by an open right-hand log column, not by a collapsed toggle or a phone-wide sheet', () => {
    const stage = r(0, 900, 0, 1440), covers = { top: r(0, 76, 0, 1440), bottom: r(747, 876, 24, 1000) }
    expect(hudInsets(stage, { ...covers, side: r(84, 772, 1032, 1416) })).toEqual({ top: 76, bottom: 153, right: 408 })
    expect(hudInsets(stage, { ...covers, side: r(84, 150, 1200, 1416) })).toEqual({ top: 76, bottom: 153 })
    expect(hudInsets(r(0, 844, 0, 390), { side: r(180, 600, 12, 378) })).toEqual({ top: 0, bottom: 0 })
  })
})
