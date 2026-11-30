import { useCallback, useEffect, useRef, useState } from 'react'
import type { GardenProps } from '../contracts'
import { Button } from '../ui/Button'
import { useWorld } from '../world/context'
import { recordReplay, type RecordResult } from './recordReplay'
import { ShareScreen } from './ShareScreen'

export interface WorldShareProps extends GardenProps {
  firstRun?: boolean
  onBack?: () => void
  /** Called while an export owns the replay clock so the host can lock conflicting replay actions. */
  onBusyChange?: (busy: boolean) => void
}
type Take = Exclude<RecordResult, { kind: 'cancelled' }>

/** Shares the 3D home view: PNG through the world handle, plus a recorded time-lapse (WebM, or PNG when unsupported). */
export function WorldShare({ sessions, firstRun, onBack, onBusyChange }: WorldShareProps) {
  const world = useWorld()
  const { handle } = world
  const worldRef = useRef(world)
  worldRef.current = world
  const abort = useRef<AbortController | null>(null)
  const [recording, setRecording] = useState(false)
  const [take, setTake] = useState<(Take & { url: string }) | null>(null)
  const [error, setError] = useState<string | null>(null)
  const capture = useCallback(() => {
    const h = handle.current
    return h ? h.capturePng() : Promise.reject(new Error('The world is still loading. Try again in a moment.'))
  }, [handle])
  useEffect(() => () => abort.current?.abort(), [])
  useEffect(() => () => { if (take) URL.revokeObjectURL(take.url) }, [take])

  const record = useCallback(async () => {
    const h = handle.current
    if (!h) return
    const ctl = new AbortController()
    abort.current = ctl
    setError(null); setTake(null); setRecording(true); onBusyChange?.(true)
    try {
      const res = await recordReplay({
        world: h, signal: ctl.signal,
        replay: { state: () => worldRef.current.replay, controls: worldRef.current.replay },
      })
      if (res.kind !== 'cancelled') setTake({ ...res, url: URL.createObjectURL(res.blob) })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Recording failed.')
    } finally {
      abort.current = null; setRecording(false); onBusyChange?.(false)
    }
  }, [handle, onBusyChange])

  if (!handle.current) {
    // No live world (2D fallback or first frame pending): keep the 2D card export.
    return <ShareScreen sessions={sessions} firstRun={firstRun} onBack={onBack} />
  }
  return (
    <div data-testid="share-world" className="flex flex-col gap-4">
      <ShareScreen sessions={sessions} firstRun={firstRun} onBack={onBack} capture={capture} />
      <div className="flex flex-wrap items-center gap-3" aria-label="Time-lapse">
        <Button data-testid="share-record" disabled={recording} onClick={record}>Record time-lapse</Button>
        {recording && <Button variant="quiet" data-testid="share-cancel" onClick={() => abort.current?.abort()}>Cancel</Button>}
        {recording && <p role="status">Recording the time-lapse. Keep this tab open.</p>}
        {error && <p role="alert">{error}</p>}
        {take?.kind === 'png' && <p role="status">This browser can't record video, so here is a picture instead.</p>}
        {take && (
          <a data-testid="share-download" className="underline" href={take.url}
            download={take.kind === 'webm' ? 'bloom-timelapse.webm' : 'bloom-world.png'}>
            {take.kind === 'webm' ? 'Download WebM' : 'Download PNG'}
          </a>
        )}
      </div>
    </div>
  )
}
