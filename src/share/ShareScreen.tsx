import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { GardenProps } from '../contracts'
import { Button } from '../ui/Button'
import { Panel } from '../ui/Panel'
import { GardenPreview } from '../garden/GardenScreen'
import { DEMO_LABEL, demoSessions, withoutDemo } from '../garden/samples'
import { composeGarden } from './composeGarden'
import { canCopyPng, copyPng, downloadPng, renderGardenPng } from './export'

export interface ShareScreenProps extends GardenProps {
  firstRun?: boolean
  onBack?: () => void
  render?: (card: HTMLElement) => Promise<Blob>
  /** Optional world capture (home-view PNG). Composed with focus time; without it the 2D card export is used. */
  capture?: () => Promise<Blob>
}

type Preview = { status: 'rendering' } | { status: 'ready'; blob: Blob; url: string } | { status: 'error'; message: string }
const msg = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.')

export function ShareScreen({ sessions, firstRun = false, onBack, render: renderCard = renderGardenPng, capture }: ShareScreenProps) {
  const earned = withoutDemo(sessions)
  const sample = firstRun && earned.length === 0
  const shown = sample ? demoSessions : sessions
  const minutes = sample ? 0 : earned.reduce((sum, s) => sum + s.minutes, 0)
  const render = useMemo(
    () => (capture ? () => composeGarden(capture, { sessions: earned, sample }) : renderCard),
    [capture, renderCard, shown],
  )
  const cardRef = useRef<HTMLDivElement>(null)
  const [preview, setPreview] = useState<Preview>({ status: 'rendering' })
  const [attempt, setAttempt] = useState(0)
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => {
    let stale = false
    let url: string | null = null
    setPreview({ status: 'rendering' })
    setNote(null)
    render(cardRef.current!).then(
      (blob) => {
        if (stale) return
        url = URL.createObjectURL(blob)
        setPreview({ status: 'ready', blob, url })
      },
      (e) => { if (!stale) setPreview({ status: 'error', message: msg(e) }) },
    )
    return () => {
      stale = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [render, attempt, shown])

  const copy = useCallback(async () => {
    if (preview.status !== 'ready') return
    try {
      await copyPng(preview.blob)
      setNote({ ok: true, text: 'Copied to clipboard.' })
    } catch (e) {
      setNote({ ok: false, text: msg(e) })
    }
  }, [preview])

  const ready = preview.status === 'ready'
  return (
    <Panel tone="meadow" className="p-6 flex flex-col gap-6" aria-label="Share your garden">
      <h1 className="text-2xl font-semibold">Share your garden</h1>
      <div className="relative">
        <div ref={cardRef} aria-label="Garden card" className="card p-6 flex flex-col gap-4 absolute left-[-9999px] top-0 w-[640px]">
          <h2 className="text-xl font-semibold">My Bloom garden</h2>
          {sample && <p>{DEMO_LABEL}</p>}
          <GardenPreview sessions={shown} />
          <p>{sample ? 'Sample card, no focus time earned yet' : `Total focus: ${minutes} min`}</p>
        </div>
        {preview.status === 'rendering' && <p role="status">Rendering your garden…</p>}
        {ready && <img src={preview.url} alt="Preview of your garden card" className="w-full" />}
        {preview.status === 'error' && (
          <div role="alert" className="flex flex-col gap-2">
            <p>Could not make the image. {preview.message}</p>
            <Button variant="quiet" onClick={() => setAttempt((n) => n + 1)}>Try again</Button>
          </div>
        )}
      </div>
      {sample && <p role="note">{DEMO_LABEL}. This card is a sample.</p>}
      {note && <p role={note.ok ? 'status' : 'alert'}>{note.text}</p>}
      {ready && !canCopyPng() && <p>Copying is not available in this browser. Use Download instead.</p>}
      <div className="flex gap-3">
        <Button disabled={!ready} onClick={() => ready && downloadPng(preview.blob)}>Download PNG</Button>
        <Button variant="quiet" disabled={!ready || !canCopyPng()} onClick={copy}>Copy image</Button>
        {onBack && <Button variant="quiet" onClick={onBack}>Back</Button>}
      </div>
    </Panel>
  )
}
