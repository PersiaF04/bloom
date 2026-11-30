import { describe, expect, it } from 'vitest'
import { cleanText, isTeamCode, parseCursor, parseJoin, parsePlant } from './validate'

const NOW = Date.UTC(2026, 10, 30, 12)
const plant = { memberId: 'm-1', secret: 'S'.repeat(43), sessionId: 's-1', minutes: 25, species: 'bush', hue: 120, at: NOW - 1000 }

describe('team input validation', () => {
  it('accepts only 10-char codes from the alphabet', () => {
    expect(isTeamCode('abc234defg')).toBe(true)
    for (const bad of ['abc234def', 'abc234defgh', 'ABC234DEFG', 'abc234def0', 'abc234defl', '../../etc/', 42, null]) {
      expect(isTeamCode(bad)).toBe(false)
    }
  })

  it('cleans display names and enforces 1..24 characters', () => {
    expect(parseJoin({ displayName: '  Sam \n\u0007 Lee‮ ' })).toEqual({ displayName: 'Sam Lee' })
    expect(parseJoin({ displayName: 'x'.repeat(24) })).not.toBeNull()
    expect(parseJoin({ displayName: 'x'.repeat(25) })).toBeNull()
    expect(parseJoin({ displayName: '   ' })).toBeNull()
    expect(parseJoin({ displayName: 7 })).toBeNull()
    expect(parseJoin({ displayName: 'Sam', admin: true })).toBeNull()
    expect(parseJoin(['Sam'])).toBeNull()
    expect(cleanText('🌳'.repeat(24), 24)).not.toBeNull()
  })

  it('accepts a valid plant and drops task text unless shared', () => {
    expect(parsePlant(plant, NOW)).toEqual(plant)
    expect(parsePlant({ ...plant, task: 'secret' }, NOW)).toEqual(plant)
    expect(parsePlant({ ...plant, shareTask: false, task: 'secret' }, NOW)).toEqual(plant)
    expect(parsePlant({ ...plant, shareTask: true, task: ' Write  report ' }, NOW)).toEqual({ ...plant, task: 'Write report' })
    expect(parsePlant({ ...plant, shareTask: true, task: 'x'.repeat(81) }, NOW)).toBeNull()
  })

  it.each([
    ['NaN minutes', { minutes: NaN }], ['Infinity hue', { hue: Infinity }], ['fractional minutes', { minutes: 2.5 }],
    ['zero minutes', { minutes: 0 }], ['too many minutes', { minutes: 241 }], ['hue 360', { hue: 360 }],
    ['negative hue', { hue: -1 }], ['string minutes', { minutes: '25' }], ['unknown species', { species: 'cactus' }],
    ['future at', { at: NOW + 2 * 86_400_000 }], ['ancient at', { at: 0 }], ['bad member id', { memberId: 'a b' }], ['missing secret', { secret: undefined }], ['short secret', { secret: 'abc' }],
    ['long session id', { sessionId: 'x'.repeat(65) }], ['extra key', { displayName: 'Mallory' }], ['non-bool share', { shareTask: 'yes' }],
  ])('rejects %s', (_, patch) => {
    expect(parsePlant({ ...plant, ...patch }, NOW)).toBeNull()
  })

  it('parses the since cursor', () => {
    expect(parseCursor(null)).toBe(0)
    expect(parseCursor('17')).toBe(17)
    for (const bad of ['-1', '1.5', '1e3', '', 'abc', '9999999999']) expect(parseCursor(bad)).toBeNull()
  })
})
