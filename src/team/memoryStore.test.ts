import { describe, expect, it } from 'vitest'
import { MAX_MEMBERS, PAGE_SIZE } from './contracts'
import { createMemoryStore } from './memoryStore'

const plant = (memberId: string, sessionId: string) => ({ memberId, sessionId, minutes: 25, species: 'bush' as const, hue: 90, at: 1 })

describe('memory TeamStore', () => {
  let n = 0
  const store = () => createMemoryStore(() => `m${++n}`)

  it('creates unique teams and joins members', async () => {
    const s = store()
    expect(await s.createTeam('abc234defg', 1)).toBe(true)
    expect(await s.createTeam('abc234defg', 2)).toBe(false)
    const sam = await s.join('abc234defg', 'Sam', 3)
    expect(sam).toMatchObject({ displayName: 'Sam', joinedAt: 3 })
    expect(await s.join('zzzzzzzzzz', 'Sam', 3)).toBeNull()
    expect((await s.plantsSince('abc234defg', 0))?.members).toEqual([sam])
  })

  it('caps members', async () => {
    const s = store()
    await s.createTeam('abc234defg', 1)
    for (let i = 0; i < MAX_MEMBERS; i++) expect(await s.join('abc234defg', `p${i}`, 1)).not.toBeNull()
    expect(await s.join('abc234defg', 'late', 1)).toBeNull()
  })

  it('appends plants with the member name, idempotently, and pages by cursor', async () => {
    const s = store()
    await s.createTeam('abc234defg', 1)
    const sam = (await s.join('abc234defg', 'Sam', 1))!
    expect(await s.addPlant('zzzzzzzzzz', plant(sam.id, 's1'))).toBe('not-found')
    expect(await s.addPlant('abc234defg', plant('stranger', 's1'))).toBe('not-member')
    expect(await s.addPlant('abc234defg', plant(sam.id, 's1'))).toBe('ok')
    expect(await s.addPlant('abc234defg', plant(sam.id, 's1'))).toBe('duplicate')
    const first = (await s.plantsSince('abc234defg', 0))!
    expect(first.plants).toEqual([{ ...plant(sam.id, 's1'), displayName: 'Sam' }])
    expect(first).toMatchObject({ cursor: 1, more: false })
    expect((await s.plantsSince('abc234defg', first.cursor))!.plants).toEqual([])
    expect((await s.plantsSince('abc234defg', 99))!.cursor).toBe(1)
    for (let i = 0; i < PAGE_SIZE + 5; i++) await s.addPlant('abc234defg', plant(sam.id, `p${i}`))
    const page = (await s.plantsSince('abc234defg', 1))!
    expect(page).toMatchObject({ cursor: 1 + PAGE_SIZE, more: true })
    expect(page.plants).toHaveLength(PAGE_SIZE)
    expect(await s.plantsSince('nope234567', 0)).toBeNull()
  })
})
