/** Composes a whole-garden share card: captured island image plus earned focus time. Independent of the 2D exporter. */
import type { Session } from '../contracts'
import { ExportError } from './export'

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024
export const SAMPLE_LABEL = 'Sample garden, no focus time earned'

export interface ComposeMeta { sessions: Session[]; sample: boolean }
export interface ComposeDeps {
  decode: (blob: Blob) => Promise<{ width: number; height: number }>
  createCanvas: (w: number, h: number) => HTMLCanvasElement
}

const defaultDeps: ComposeDeps = {
  decode: (blob) => createImageBitmap(blob),
  createCanvas: (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h }),
}

export function formatFocus(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = Math.round(minutes % 60)
  return h > 0 ? `${h}h ${m}m` : `${m}m`
}

const BAR = 96

/** `capture` yields the garden PNG; its rejection propagates as ExportError('render'). */
export async function composeGarden(
  capture: () => Promise<Blob>,
  meta: ComposeMeta,
  deps: ComposeDeps = defaultDeps,
): Promise<Blob> {
  const image = await capture().catch((cause: unknown) => {
    throw new ExportError(`Could not capture the garden: ${String(cause)}`, 'render')
  })
  if (image.type !== 'image/png' || image.size === 0 || image.size > MAX_IMAGE_BYTES)
    throw new ExportError('The garden capture is not a valid PNG image', 'render')
  const bitmap = await deps.decode(image).catch(() => {
    throw new ExportError('The garden capture could not be decoded', 'render')
  })
  const canvas = deps.createCanvas(bitmap.width, bitmap.height + BAR)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new ExportError('Canvas is not available', 'unsupported')
  ctx.fillStyle = '#1d5c45'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap as CanvasImageSource, 0, 0)
  ctx.fillStyle = '#f4f9e8'
  ctx.font = '600 32px sans-serif'
  const total = meta.sessions.reduce((n, s) => n + s.minutes, 0)
  ctx.fillText(meta.sample ? SAMPLE_LABEL : `Total focus: ${formatFocus(total)}`, 24, bitmap.height + 58)
  const out = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!out || out.type !== 'image/png' || out.size === 0) throw new ExportError('Composition did not produce a PNG image', 'render')
  return out
}
