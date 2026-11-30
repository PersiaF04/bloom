import { useRef } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import type { AudioEngine } from '../audio/engine'
import { saveTaskName } from '../focus/taskMetadata'
import { progressionFor } from '../progression/model'
import { saveSessions } from '../storage'
import { TOUR_KEY } from './contracts'
import { FIXTURE_NOW, worldSessions } from './fixtures'
import { useWorldSession } from './useWorldSession'
import { WorldScreen } from './WorldScreen'

let t = FIXTURE_NOW
const sessions = worldSessions(5), row = (i: number) => document.querySelector(`[data-session-id="${sessions[i].id}"]`)!
const audio: AudioEngine = { enabled: false, enable: async () => {}, disable: () => {}, play: () => {}, dispose: () => {} }
function Harness({ share }: { share?: string }) {
  const task = useRef('')
  const world = useWorldSession({ now: () => t, debug: true, tickMs: 100, audio, task: () => task.current })
  return <WorldScreen world={world} debug onTaskChange={(v) => { task.current = v }}
    viewport={(s) => <div data-testid="viewport">{s.length} plants</div>} share={share && <button>{share}</button>} />
}
const mount = (share?: string) => render(<Harness share={share} />)
const replay = () => within(screen.getByTestId('world-replay')), advance = (ms: number) => act(() => { t += ms; vi.advanceTimersByTime(ms) })

beforeEach(() => { vi.useFakeTimers(); t = FIXTURE_NOW; localStorage.clear(); localStorage.setItem(TOUR_KEY, '1') })
afterEach(() => vi.useRealTimers())
describe('WorldScreen composition (real useWorldSession)', () => {
  it('feeds stored history to the viewport, HUD, log, replay and summary, with one primary action', () => {
    saveSessions(sessions); saveTaskName(sessions[1].id, 'Write report')
    mount()
    expect(screen.getByTestId('viewport')).toHaveTextContent('5 plants')
    expect(screen.getByText(`Level ${progressionFor(sessions, FIXTURE_NOW).level}`)).toBeInTheDocument()
    expect(row(1)).toHaveTextContent('Write report'); fireEvent.click(row(1))
    expect(row(1)).toHaveAttribute('aria-pressed', 'true'); fireEvent.click(replay().getByText('Play'))
    expect(replay().getByText('Today')).toBeInTheDocument()
    const primary = screen.getAllByRole('button').filter((b) => b.className.includes('bg-coin'))
    expect(primary.map((b) => b.textContent)).toEqual(['Start focusing'])
    expect(screen.queryByText('Sample garden')).toBeNull()
  })
  it('starts on the sample garden, runs a live session from the tray and gives up', () => {
    mount()
    expect(screen.getByRole('note')).toHaveTextContent('Sample garden')
    fireEvent.click(screen.getByLabelText('1 min (debug)')); fireEvent.click(screen.getByText('Start focusing'))
    expect(screen.queryByText('Sample garden')).toBeNull()
    expect(replay().getByText('Play')).toBeDisabled()
    advance(300); expect(Number(screen.getByRole('progressbar', { name: 'Session progress' }).getAttribute('aria-valuenow'))).toBeGreaterThan(0)
    expect(screen.getByText(/left$/)).toBeInTheDocument()
    fireEvent.click(screen.getByText('Give up')); fireEvent.click(screen.getByText('Yes, give up'))
    expect(screen.getByText('Start focusing')).toBeInTheDocument(); expect(replay().getByText('Play')).toBeEnabled()
  })
  it('wires home, share slot, settings, the tour and the responsive layout', () => {
    localStorage.removeItem(TOUR_KEY)
    mount('Share world')
    fireEvent.click(within(screen.getByTestId('coach-mark')).getByText('Skip'))
    fireEvent.click(screen.getByTestId('world-home')) // no renderer yet: must not throw
    expect(within(screen.getByTestId('share-slot')).getByText('Share world')).toBeInTheDocument()
    fireEvent.click(screen.getByText('Settings'))
    expect(screen.getByTestId('settings-panel')).toBeInTheDocument()
    const css = readFileSync('src/world/screen.css', 'utf8')
    expect(css).toMatch(/grid-template-columns: minmax\(0, 8fr\) minmax\(0, 4fr\)/)
    expect(css).toMatch(/@media \(max-width: 900px\)[\s\S]*\.ws-tray \{ position: sticky; bottom: 0/)
  })
})
