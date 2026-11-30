import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TeamPanel, type TeamPanelProps } from './TeamPanel'
import { TeamToasts } from './TeamToasts'
import { TeamToggle } from './TeamToggle'
import { inviteLink, todayMinutes } from './today'

const now = new Date(2026, 10, 30, 18).getTime()
const members = [{ id: 'me', displayName: 'Ana' }, { id: 'sam', displayName: 'Sam' }]
const plant = (sessionId: string, memberId: string, minutes: number, at = now - 36e5) =>
  ({ sessionId, memberId, displayName: memberId === 'me' ? 'Ana' : 'Sam', minutes, at })
const panel = (o: Partial<TeamPanelProps> = {}) => {
  const p: TeamPanelProps = { code: null, selfId: 'me', members: [], plants: [], now, onCreate: vi.fn(), onJoin: vi.fn(), onLeave: vi.fn(), ...o }
  render(<TeamPanel {...p} />)
  return p
}
afterEach(() => vi.useRealTimers())

describe('team HUD', () => {
  it('counts only today for each member and builds an invite link', () => {
    const ps = [plant('a', 'sam', 50), plant('b', 'sam', 25, now - 864e5), plant('c', 'me', 15)]
    expect([todayMinutes(ps, 'sam', now), todayMinutes(ps, 'me', now)]).toEqual([50, 15])
    expect(inviteLink('AB12CD34EF', 'https://bloom.test')).toBe('https://bloom.test/?team=AB12CD34EF')
  })
  it('creates with a name and asks for one when missing', () => {
    const p = panel()
    fireEvent.click(screen.getByRole('button', { name: 'Create a team island' }))
    expect(p.onCreate).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Your name')).toHaveAccessibleDescription(/Add your name/)
    fireEvent.change(screen.getByLabelText('Your name'), { target: { value: ' Ana ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create a team island' }))
    expect(p.onCreate).toHaveBeenCalledWith('Ana')
  })
  it('joins with a code and a display name', () => {
    const p = panel({ initialCode: 'XY' })
    fireEvent.change(screen.getByLabelText('Your name'), { target: { value: 'Sam' } })
    fireEvent.click(screen.getByRole('button', { name: 'Join' }))
    expect(p.onJoin).toHaveBeenCalledWith('XY', 'Sam')
  })
  it('shows the code, copies the link, lists members with today\'s minutes and confirms leaving', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.assign(navigator, { clipboard: { writeText } })
    const p = panel({ code: 'AB12CD34EF', members, plants: [plant('a', 'sam', 50)] })
    expect(screen.getByText('AB12CD34EF')).toBeInTheDocument()
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Copy invite link' })) })
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('?team=AB12CD34EF'))
    expect(screen.getByText('Link copied')).toBeInTheDocument()
    const rows = screen.getAllByRole('listitem').map((li) => li.textContent)
    expect(rows).toEqual(['Ana (you)0 min today', 'Sam50 min today'])
    fireEvent.click(screen.getByRole('button', { name: 'Leave team' }))
    expect(p.onLeave).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Yes, leave this team' }))
    expect(p.onLeave).toHaveBeenCalled()
  })
  it('toggles the team view with a pressed state', () => {
    const on = vi.fn()
    render(<TeamToggle team={false} onChange={on} />)
    const b = screen.getByRole('button', { name: 'Team' })
    expect(b).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(b); expect(on).toHaveBeenCalledWith(true)
  })
  it('toasts new teammate plants only, then clears', () => {
    vi.useFakeTimers()
    const { rerender } = render(<TeamToasts plants={[plant('a', 'sam', 50)]} selfId="me" />)
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    rerender(<TeamToasts plants={[plant('a', 'sam', 50), plant('b', 'sam', 50), plant('c', 'me', 25)]} selfId="me" />)
    expect(screen.getByRole('status')).toHaveTextContent('Sam grew a tree, 50 min')
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
    act(() => { vi.advanceTimersByTime(6000) })
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })
})
