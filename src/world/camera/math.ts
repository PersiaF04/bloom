import type { Bounds, CameraTarget } from '../contracts'

export const ZOOM_MIN = 8 // pixels per world unit
export const ZOOM_MAX = 140
export const TAP_SLOP = 6 // px a pointer may travel and still be a tap
export const ELEVATION = Math.PI / 5 // camera pitch above the ground
export const AZIMUTH = Math.PI / 4 // isometric yaw
const PAD = 2 // world units of margin around the plot

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
export const clampZoom = (z: number) => clamp(z, ZOOM_MIN, ZOOM_MAX)

export function clampTarget(t: CameraTarget, b: Bounds): CameraTarget {
  return { x: clamp(t.x, b.minX, b.maxX), z: clamp(t.z, b.minZ, b.maxZ), zoom: clampZoom(t.zoom) }
}

/** Zoom (px/unit) that keeps the whole plot, diamond-projected, inside the viewport while the camera looks at `at`
 *  (default: the plot's centre; home looks at the newest district), with PAD/2 world units of margin on every side. */
export function fitZoom(b: Bounds, width: number, height: number, at?: { x: number; z: number }): number {
  const cx = at?.x ?? (b.minX + b.maxX) / 2, cz = at?.z ?? (b.minZ + b.maxZ) / 2, m = PAD / 2
  const c = Math.cos(AZIMUTH), s = Math.sin(AZIMUTH)
  let sx = 1e-6, sy = 1e-6 // farthest screen-horizontal / vertical reach of a corner from the target, in world units
  for (const x of [b.minX - m, b.maxX + m]) for (const z of [b.minZ - m, b.maxZ + m]) {
    sx = Math.max(sx, Math.abs((x - cx) * c - (z - cz) * s))
    sy = Math.max(sy, Math.abs((x - cx) * s + (z - cz) * c) * Math.sin(ELEVATION))
  }
  return clampZoom(Math.min(width / 2 / sx, height / 2 / sy))
}

/** Screen px the HUD covers over the canvas: the headline/top bar above and the seed tray below. */
export interface Insets { top: number; bottom: number; right?: number } // right: a floating side panel (session log)
export const NO_INSETS: Insets = { top: 0, bottom: 0 }
/** Re-frame (snap home) only on the first HUD measurement, never when a measured HUD later resizes. */
export const shouldRefitOnInsets = (prev: Insets | null, next: Insets) =>
  prev === null || (prev.top === 0 && prev.bottom === 0 && (next.top !== 0 || next.bottom !== 0))
/** Fit zoom for the free band between the HUD insets, so the island never sits under the headline or the tray. */
export const framedZoom = (b: Bounds, width: number, height: number, at: { x: number; z: number }, i: Insets) =>
  fitZoom(b, Math.max(1, width - (i.right ?? 0)), Math.max(1, height - i.top - i.bottom), at)
/** Where the camera looks so that `t` appears centred in that free band, not in the middle of the canvas. */
export function lookPoint(t: CameraTarget, i: Insets): { x: number; z: number } {
  const o = panDelta(-(i.right ?? 0) / 2, (i.top - i.bottom) / 2, t.zoom)
  return { x: t.x + o.x, z: t.z + o.z }
}

/** Frame-rate independent exponential smoothing. */
export const damp = (cur: number, goal: number, lambda: number, dt: number) =>
  goal + (cur - goal) * Math.exp(-lambda * dt)

/** One smoothing step; reduced motion moves immediately. */
export function step(c: CameraTarget, g: CameraTarget, dt: number, reduced: boolean, lambda = 9): CameraTarget {
  if (reduced) return { ...g }
  return { x: damp(c.x, g.x, lambda, dt), z: damp(c.z, g.z, lambda, dt), zoom: damp(c.zoom, g.zoom, lambda, dt) }
}

/** Screen-pixel drag -> world delta of the target (dragging moves the world with the finger). */
export function panDelta(dxPx: number, dyPx: number, zoom: number): { x: number; z: number } {
  const sx = -dxPx / zoom
  const sy = -dyPx / (zoom * Math.sin(ELEVATION))
  const c = Math.cos(AZIMUTH), s = Math.sin(AZIMUTH)
  return { x: sx * c + sy * s, z: -sx * s + sy * c }
}

export const wheelZoom = (zoom: number, deltaY: number) => clampZoom(zoom * Math.exp(-deltaY * 0.0015))
export const pinchZoom = (zoom: number, startDist: number, dist: number) => clampZoom(zoom * (dist / Math.max(1, startDist)))
export const isTap = (dist: number) => dist <= TAP_SLOP

const KEYS: Record<string, [number, number]> = {
  w: [0, -1], arrowup: [0, -1], s: [0, 1], arrowdown: [0, 1], a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0] }
/** Screen-space direction (unit) for a held key set, or null. */
export function keyVector(held: Iterable<string>): { x: number; z: number } | null {
  let x = 0, y = 0
  for (const k of held) { const v = KEYS[k.toLowerCase()]; if (v) { x += v[0]; y += v[1] } }
  const len = Math.hypot(x, y)
  if (!len) return null
  const p = panDelta(-x / len, -y / len, 1)
  return { x: p.x * Math.sin(ELEVATION), z: p.z * Math.sin(ELEVATION) }
}

/** True when a key event should drive the camera (not typing, no modifiers). */
export function keyboardScoped(e: { target: EventTarget | null; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean }): boolean {
  if (e.ctrlKey || e.metaKey || e.altKey) return false
  const el = e.target as HTMLElement | null
  if (!el || !el.tagName) return true
  return !(/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable)
}
