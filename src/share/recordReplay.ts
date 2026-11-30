/** Records the time-lapse from the real renderer canvas as WebM; falls back to a PNG of the home view. */
import type { ReplayControls, ReplayState, WorldHandle } from '../world/contracts'

export const MIME_CANDIDATES = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
export const MAX_DURATION_MS = 15_000
export const FPS = 30

export type RecordResult =
  | { kind: 'webm'; blob: Blob; mime: string }
  | { kind: 'png'; blob: Blob }
  | { kind: 'cancelled' }

export interface RecordOptions {
  world: WorldHandle
  replay: { state: () => ReplayState; controls: ReplayControls }
  durationMs?: number
  signal?: AbortSignal
  /** Test seams. */
  recorderCtor?: typeof MediaRecorder | undefined
  raf?: (cb: (t: number) => void) => number
  now?: () => number
}

/** First MIME the browser can record, or null. */
export function pickMime(ctor: { isTypeSupported?: (m: string) => boolean } | undefined): string | null {
  if (!ctor || typeof ctor.isTypeSupported !== 'function') return null
  return MIME_CANDIDATES.find((m) => ctor.isTypeSupported!(m)) ?? null
}

export async function recordReplay(o: RecordOptions): Promise<RecordResult> {
  const { world, replay, signal } = o
  const duration = Math.min(Math.max(o.durationMs ?? MAX_DURATION_MS, 500), MAX_DURATION_MS)
  const Ctor = 'recorderCtor' in o ? o.recorderCtor : typeof MediaRecorder === 'undefined' ? undefined : MediaRecorder
  const canvas = world.canvas()
  const mime = pickMime(Ctor)
  if (!Ctor || !mime || !canvas || typeof canvas.captureStream !== 'function') {
    return { kind: 'png', blob: await world.capturePng() }
  }
  const raf = o.raf ?? ((cb) => requestAnimationFrame(cb))
  const now = o.now ?? (() => performance.now())

  const before = replay.state()
  const camera = world.target()
  let stream: MediaStream | null = null
  let recorder: MediaRecorder | null = null
  try {
    world.home()
    replay.controls.pause()
    const { start, end } = replay.state()
    replay.controls.seek(start)
    stream = canvas.captureStream(FPS)
    const rec = new Ctor(stream, { mimeType: mime })
    recorder = rec
    const chunks: Blob[] = []
    rec.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunks.push(e.data) }
    const stopped = new Promise<void>((res) => { rec.onstop = () => res() })
    rec.start()
    const t0 = now()
    let cancelled = false
    await new Promise<void>((resolve) => {
      const tick = () => {
        if (signal?.aborted) { cancelled = true; return resolve() }
        const p = Math.min(1, (now() - t0) / duration)
        const clock = start + (end - start) * p
        replay.controls.seek(clock)
        world.renderFrame(clock)
        if (p >= 1) return resolve()
        raf(tick)
      }
      raf(tick)
    })
    if (rec.state !== 'inactive') rec.stop()
    await stopped
    if (cancelled) return { kind: 'cancelled' }
    const blob = new Blob(chunks, { type: mime })
    if (blob.size === 0) return { kind: 'png', blob: await world.capturePng() }
    return { kind: 'webm', blob, mime }
  } catch {
    if (recorder && recorder.state !== 'inactive') try { recorder.stop() } catch { /* already stopped */ }
    return { kind: 'png', blob: await world.capturePng() }
  } finally {
    stream?.getTracks().forEach((t) => t.stop())
    replay.controls.seek(before.clock)
    if (before.active) { if (before.playing) replay.controls.play() } else replay.controls.exit()
    world.focus(camera.x, camera.z, camera.zoom)
    world.renderFrame()
  }
}

/** Object URL for a download/preview; call the returned revoke when done. */
export function blobUrl(blob: Blob): { url: string; revoke: () => void } {
  const url = URL.createObjectURL(blob)
  return { url, revoke: () => URL.revokeObjectURL(url) }
}
