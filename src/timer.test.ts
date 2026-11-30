import { describe, expect, it } from 'vitest'
import { initialPhase, timerReducer, type PhaseEvent, type TimerPhase } from './timer'

const run = (events: PhaseEvent[], s: TimerPhase = initialPhase) => events.reduce(timerReducer, s)
const start = (at = 0, minutes = 1, debug = false): PhaseEvent => ({ type: 'start', at, minutes, debug })

describe('timerReducer', () => {
  it('starts running with normal minutes of 60000 ms', () => {
    const s = run([start(1000, 25)])
    expect(s).toMatchObject({ status: 'running', durationMs: 1_500_000, startedAt: 1000, progress: 0 })
  })

  it('uses 1000 ms per minute in debug mode', () => {
    const s = run([start(0, 5, true)])
    expect(s.durationMs).toBe(5000)
    expect(run([{ type: 'tick', at: 5000 }], s).status).toBe('finished')
  })

  it('ticks update clamped progress', () => {
    const s = run([start(0, 1), { type: 'tick', at: 30000 }])
    expect(s.progress).toBe(0.5)
    expect(run([{ type: 'tick', at: -500 }], s).progress).toBe(0)
  })

  it('finishes on the exact elapsed boundary but not 1 ms before', () => {
    const s = run([start(0, 1)])
    expect(run([{ type: 'tick', at: 59999 }], s).status).toBe('running')
    expect(run([{ type: 'tick', at: 60000 }], s)).toMatchObject({ status: 'finished', progress: 1 })
  })

  it('a delayed tick finishes with progress clamped to 1', () => {
    expect(run([{ type: 'tick', at: 10_000_000 }], run([start(0, 1)])).progress).toBe(1)
  })

  it('finish before elapsed is ignored; after elapsed completes', () => {
    const s = run([start(0, 1)])
    expect(run([{ type: 'finish', at: 1000 }], s).status).toBe('running')
    expect(run([{ type: 'finish', at: 60000 }], s).status).toBe('finished')
  })

  it('rejects duplicate completion', () => {
    const done = run([start(0, 1), { type: 'finish', at: 60000 }])
    expect(timerReducer(done, { type: 'finish', at: 70000 })).toBe(done)
    expect(timerReducer(done, { type: 'tick', at: 70000 })).toBe(done)
    expect(timerReducer(done, { type: 'abandon', at: 70000 })).toBe(done)
  })

  it('abandon wilts a running timer keeping partial progress', () => {
    const s = run([start(0, 1), { type: 'abandon', at: 15000 }])
    expect(s).toMatchObject({ status: 'wilted', progress: 0.25 })
    expect(timerReducer(s, { type: 'abandon', at: 16000 })).toBe(s)
  })

  it('ignores events while idle and a second start while running', () => {
    expect(timerReducer(initialPhase, { type: 'tick', at: 5 })).toBe(initialPhase)
    expect(timerReducer(initialPhase, { type: 'abandon', at: 5 })).toBe(initialPhase)
    const s = run([start(0, 1)])
    expect(timerReducer(s, start(500, 9))).toBe(s)
  })

  it('permits restarting from finished and wilted', () => {
    const done = run([start(0, 1), { type: 'tick', at: 60000 }])
    expect(run([start(70000, 2)], done)).toMatchObject({ status: 'running', startedAt: 70000, durationMs: 120000 })
    const wilted = run([start(0, 1), { type: 'abandon', at: 10 }])
    expect(run([start(5000, 1)], wilted).status).toBe('running')
  })

  it('rejects non-positive minutes', () => {
    expect(timerReducer(initialPhase, start(0, 0))).toBe(initialPhase)
  })
})
