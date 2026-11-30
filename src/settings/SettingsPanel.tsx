import { useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react'
import { Button } from '../ui/Button'
import type { GardenMode } from '../wave2/contracts'
import { exportBackup, importBackup, MAX_BACKUP_BYTES, resetGarden } from './backup'
import { usePreferences } from './preferences'

export interface SettingsPanelProps {
  open: boolean
  onClose: () => void
  /** Called only after a successful import or reset, so the world can reload from storage. */
  onChanged: () => void
  view: GardenMode
  onView: (m: GardenMode) => void
}

type Note = { kind: 'ok' | 'error'; text: string }
const MOTION = [['system', 'Follow my device'], ['reduced', 'Calm (reduced)'], ['full', 'Full motion']] as const
const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), [href]'

const readText = (f: File) => new Promise<string>((ok, no) => {
  const r = new FileReader()
  r.onload = () => ok(String(r.result))
  r.onerror = () => no(r.error)
  r.readAsText(f)
})

export function SettingsPanel({ open, onClose, onChanged, view, onView }: SettingsPanelProps) {
  const { preferences, error, update } = usePreferences()
  const [note, setNote] = useState<Note | null>(null)
  const [confirming, setConfirming] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const file = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    const before = document.activeElement as HTMLElement | null
    box.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus()
    return () => { setNote(null); setConfirming(false); before?.focus?.() }
  }, [open])
  const mounted = useRef(false)
  useEffect(() => {
    // Keep focus inside the dialog when the confirmation appears or goes away.
    if (!open) { mounted.current = false; return }
    if (!mounted.current) { mounted.current = true; return }
    const target = confirming ? '[data-focus="keep"]' : '[data-focus="reset"]'
    box.current?.querySelector<HTMLElement>(target)?.focus()
  }, [confirming, open])
  if (!open) return null
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); if (confirming) setConfirming(false); else onClose(); return }
    if (e.key !== 'Tab') return
    const items = [...(box.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])]
    const first = items[0], last = items[items.length - 1]
    if (!first || !last) return
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
  }
  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(exportBackup(), null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `bloom-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    setNote({ kind: 'ok', text: 'Backup downloaded.' })
  }
  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    if (f.size > MAX_BACKUP_BYTES) return setNote({ kind: 'error', text: 'This backup file is too large.' })
    let text: string
    try { text = await readText(f) } catch { return setNote({ kind: 'error', text: 'That file could not be read.' }) }
    const r = importBackup(text)
    if (!r.ok) return setNote({ kind: 'error', text: r.message })
    setNote({ kind: 'ok', text: 'Backup restored.' })
    onChanged()
  }
  const reset = () => {
    const r = resetGarden()
    setConfirming(false)
    if (!r.ok) return setNote({ kind: 'error', text: r.message })
    setNote({ kind: 'ok', text: 'Garden reset.' })
    onChanged()
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/50 p-4" onClick={onClose}>
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby="settings-title" data-testid="settings-panel"
        className="panel w-full max-w-md" onKeyDown={onKey} onClick={(e) => e.stopPropagation()}>
        <h2 id="settings-title" className="font-display text-2xl">Settings</h2>
        <label className="mt-4 flex items-center gap-3">
          <input type="checkbox" checked={preferences.sound} onChange={(e) => update({ sound: e.target.checked })} />
          Sound
        </label>
        <fieldset className="mt-4">
          <legend className="font-medium">Motion</legend>
          {MOTION.map(([v, label]) => (
            <label key={v} className="mr-4 inline-flex items-center gap-2">
              <input type="radio" name="motion" checked={preferences.motion === v} onChange={() => update({ motion: v })} />
              {label}
            </label>
          ))}
        </fieldset>
        <label className="mt-4 flex items-center gap-3">
          <input type="checkbox" checked={view === '2d'} onChange={(e) => onView(e.target.checked ? '2d' : '3d')} />
          Use the flat 2D garden
        </label>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button variant="quiet" onClick={download}>Download backup</Button>
          <Button variant="quiet" onClick={() => file.current?.click()}>Import backup</Button>
          <input ref={file} type="file" accept="application/json,.json" hidden aria-label="Backup file" onChange={pick} />
        </div>
        {confirming ? (
          <div role="group" aria-label="Confirm reset" className="mt-5 rounded-m border-2 border-rule p-3">
            <p>Reset the garden? Every plant, task name and setting is deleted. Download a backup first.</p>
            <div className="mt-3 flex gap-3">
              <Button variant="quiet" data-focus="keep" onClick={() => setConfirming(false)}>Keep my garden</Button>
              <Button variant="quiet" onClick={reset}>Yes, reset</Button>
            </div>
          </div>
        ) : (
          <Button variant="quiet" data-focus="reset" className="mt-5" onClick={() => setConfirming(true)}>Reset garden…</Button>
        )}
        <div role="status" aria-live="polite" className="mt-4 min-h-6">
          {(error || note) && <p>{error ? `${error.message} Your choice applies until you close the tab.` : note!.text}</p>}
        </div>
        <Button className="mt-2" onClick={onClose}>Done</Button>
      </div>
    </div>
  )
}
