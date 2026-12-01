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
    // Full-viewport world; the HUD floats over it, framed by the measured insets.
    expect(css).toMatch(/\.ws \{[^}]*height: 100svh; overflow: hidden/)
    expect(css).toMatch(/\.ws-stage \{ position: absolute; inset: 0; \}/)
    expect(css).toMatch(/\.ws-tray \{ position: absolute; z-index: 4;[^}]*bottom: 1\.5rem/)
    expect(css).toMatch(/\.ws-side \{ position: absolute; z-index: 4; right: 1\.5rem; top: calc\(var\(--hud-top\)/)
    expect(css).toMatch(/@media \(max-width: 900px\)[\s\S]*\.ws-tray \{ left: \.5rem; right: \.5rem; bottom: \.5rem; \}/)
  })
  it('opens the floating session log on desktop and keeps it closed on phones, keeping DOM focus order', () => {
    const log = () => screen.getByRole('button', { name: /Session log/ })
    const wide = (matches: boolean) => vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('min-width') ? matches : false, media: q, addEventListener() {}, removeEventListener() {} }))
    saveSessions(sessions); wide(true)
    const { unmount } = mount(); expect(log()).toHaveAttribute('aria-expanded', 'true'); unmount()
    wide(false); mount(); expect(log()).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(log()); expect(log()).toHaveAttribute('aria-expanded', 'true')
    const order = [screen.getByText('Settings'), screen.getByText('Start focusing'), log()]
    expect(order.every((el, i) => i === 0 || order[i - 1].compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true)
    vi.unstubAllGlobals()
  })
})
