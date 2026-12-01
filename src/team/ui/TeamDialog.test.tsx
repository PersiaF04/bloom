import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { TeamRequestError } from '../client'
import type { TeamState } from '../useTeam'
import { TeamDialog, failureText, inviteCodeFromUrl } from './TeamDialog'

const team = (over: Partial<TeamState> = {}): TeamState => ({
  membership: null, status: 'solo', members: [], plants: [], arrived: [], queued: 0,
  create: vi.fn(async () => undefined), join: vi.fn(async () => undefined), leave: vi.fn(), setShareTasks: vi.fn(), ...over })

describe('TeamDialog', () => {
  it('reads the invite code from the link', () => {
    expect(inviteCodeFromUrl('?team=abc123')).toBe('abc123')
    expect(inviteCodeFromUrl('?team=%20')).toBeUndefined()
    expect(inviteCodeFromUrl('')).toBeUndefined()
  })
  it('says what went wrong in plain words', () => {
    expect(failureText(new TeamRequestError(404, 'not_found'))).toMatch(/No team island has that invite code/)
    expect(failureText(new TeamRequestError(429, 'rate_limited'))).toMatch(/Too many tries/)
    expect(failureText(new TypeError('fetch failed'))).toMatch(/Your own garden is safe/)
  })
  it('opens with focus inside, creates a team with your name, and closes on Escape', async () => {
    const t = team(), onClose = vi.fn()
    render(<TeamDialog open onClose={onClose} team={t} now={0} />)
    const dialog = screen.getByRole('dialog', { name: 'Team island' })
    expect(dialog.contains(document.activeElement)).toBe(true)
    fireEvent.change(screen.getByLabelText('Your name'), { target: { value: 'Ana' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create a team island' }))
    expect(t.create).toHaveBeenCalledWith('Ana')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Create a team island' })).toBeEnabled())
    fireEvent.keyDown(dialog, { key: 'Escape' })
    expect(onClose).toHaveBeenCalled()
  })
  it('shows a failed join as an alert and keeps the dialog open', async () => {
    const t = team({ join: vi.fn(async () => { throw new TeamRequestError(404, 'not_found') }) })
    render(<TeamDialog open onClose={vi.fn()} team={t} now={0} />)
    fireEvent.change(screen.getByLabelText('Your name'), { target: { value: 'Sam' } })
    fireEvent.change(screen.getByLabelText('Invite code'), { target: { value: 'nope' } })
    fireEvent.click(screen.getByRole('button', { name: 'Join' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('No team island has that invite code')
  })
})
