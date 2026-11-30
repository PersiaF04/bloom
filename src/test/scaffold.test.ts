import { sessions } from './fixtures'

describe('scaffold', () => {
  it('has deterministic fixtures', () => {
    expect(sessions).toHaveLength(3)
    expect(sessions[0].finishedAt - sessions[0].startedAt).toBe(25 * 60_000)
  })
})
