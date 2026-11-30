import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { STORAGE_KEY } from '../storage'
import { SettingsPanel } from './SettingsPanel'

afterEach(() => { vi.restoreAllMocks(); localStorage.clear() })
const setup = () => {
  const p = { onClose: vi.fn(), onChanged: vi.fn(), onView: vi.fn() }
  return render(<SettingsPanel open view="3d" {...p} />) && p
}
const click = (el: HTMLElement) => fireEvent.click(el)
const upload = (text: string) =>
  fireEvent.change(screen.getByLabelText('Backup file'), { target: { files: [new File([text], 'b.json', { type: 'application/json' })] } })

describe('SettingsPanel', () => {
  it('is a labelled modal dialog, traps Tab and closes on Escape', async () => {
    const p = setup()
    expect(screen.getByRole('dialog', { name: 'Settings' })).toHaveAttribute('aria-modal', 'true')
    const done = screen.getByRole('button', { name: 'Done' })
    done.focus()
    fireEvent.keyDown(done, { key: 'Tab' })
    expect(screen.getByRole('checkbox', { name: 'Sound' })).toHaveFocus()
    fireEvent.keyDown(screen.getByRole('checkbox', { name: 'Sound' }), { key: 'Tab', shiftKey: true })
    expect(done).toHaveFocus()
    fireEvent.keyDown(done, { key: 'Escape' })
    expect(p.onClose).toHaveBeenCalled()
  })
  it('cancelling reset keeps data; confirming wipes and refreshes', async () => {
    localStorage.setItem(STORAGE_KEY, 'x')
    const p = setup()
    click(screen.getByRole('button', { name: /Reset garden/ }))
    click(screen.getByRole('button', { name: 'Keep my garden' }))
    expect(localStorage.getItem(STORAGE_KEY)).toBe('x')
    expect(p.onChanged).not.toHaveBeenCalled()
    click(screen.getByRole('button', { name: /Reset garden/ }))
    click(screen.getByRole('button', { name: 'Yes, reset' }))
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
    expect(p.onChanged).toHaveBeenCalledTimes(1)
  })
  it('moves focus into the reset confirmation and back, keeping the Tab trap working', () => {
    setup()
    const reset = () => screen.getByRole('button', { name: /Reset garden/ })
    click(reset())
    const keep = screen.getByRole('button', { name: 'Keep my garden' })
    expect(keep).toHaveFocus()
    fireEvent.keyDown(keep, { key: 'Tab', shiftKey: true })
    expect(document.body).not.toHaveFocus()
    click(keep)
    expect(reset()).toHaveFocus()
    click(reset())
    fireEvent.keyDown(screen.getByRole('button', { name: 'Keep my garden' }), { key: 'Escape' })
    expect(reset()).toHaveFocus()
    click(reset())
    click(screen.getByRole('button', { name: 'Yes, reset' }))
    expect(reset()).toHaveFocus()
  })
  it('shows invalid imports without refreshing or writing', async () => {
    localStorage.setItem(STORAGE_KEY, 'x')
    const p = setup()
    upload('{nope')
    expect(await screen.findByText('This file is not valid JSON.')).toBeInTheDocument()
    expect(p.onChanged).not.toHaveBeenCalled()
    expect(localStorage.getItem(STORAGE_KEY)).toBe('x')
  })
  it('imports a valid backup and refreshes once', async () => {
    const p = setup()
    upload(JSON.stringify({ version: 1, exportedAt: 5, sessions: [{ id: 's', minutes: 25, startedAt: 1, finishedAt: 2, seed: 1 }], attempts: [], taskNames: {}, preferences: { sound: false, motion: 'full' } }))
    expect(await screen.findByText('Backup restored.')).toBeInTheDocument()
    expect(p.onChanged).toHaveBeenCalledTimes(1)
  })
  it('reports failed persistence and does not refresh', async () => {
    const p = setup()
    const full = () => { throw Object.assign(new Error('full'), { name: 'QuotaExceededError' }) }
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(full)
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(full)
    click(screen.getByRole('checkbox', { name: 'Sound' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Storage is full.'))
    click(screen.getByRole('button', { name: /Reset garden/ }))
    click(screen.getByRole('button', { name: 'Yes, reset' }))
    expect(p.onChanged).not.toHaveBeenCalled()
  })
  it('reports the 2D view choice', async () => {
    const p = setup()
    click(screen.getByRole('checkbox', { name: /2D/ }))
    expect(p.onView).toHaveBeenCalledWith('2d')
  })
})
