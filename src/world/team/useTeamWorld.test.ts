import { describe, expect, it } from 'vitest'
import { buildWorld } from '../model'
import { layoutTeam, type TeamPlantIn } from './layout'
import { teamWorldModel } from './useTeamWorld'

const members = [{ id: 'm-ana', displayName: 'Ana' }, { id: 'm-sam', displayName: 'Sam' }]
const plant = (memberId: string, i: number): TeamPlantIn => ({ memberId, displayName: memberId, sessionId: `${memberId}-s${i}`, minutes: 25, at: 1000 + i })

describe('teamWorldModel', () => {
  const now = Date.UTC(2026, 11, 1, 12)
  const own = buildWorld({ sessions: [{ id: 'mine', minutes: 50, startedAt: now - 4e6, finishedAt: now - 1e6, seed: 1 }], attempts: [], names: {}, active: null, now, sample: false })
  const plants = [plant('m-ana', 0), plant('m-sam', 0), plant('m-sam', 1)]
  const layout = layoutTeam(members, plants)
  const team = teamWorldModel(own, layout, plants)

  it('draws every shared plant, in its owner\'s district, and none of your own', () => {
    expect(team.plants.map((p) => p.id).sort()).toEqual(['m-ana-s0', 'm-sam-s0', 'm-sam-s1'])
    expect(team.districts.map((d) => d.label)).toEqual(['Ana', 'Sam'])
    expect(team.bounds).toEqual(layout.bounds)
    expect(team.home).toEqual(layout.home)
  })
  it('keeps your progression and clock, and drops the active session, decorations and sample', () => {
    expect(team.progression).toBe(own.progression)
    expect(team.now).toBe(now)
    expect([team.active, team.decorations, team.sample]).toEqual([null, [], false])
  })
})
