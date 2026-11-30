import type { CapabilityDecision, CapabilityInput, FallbackReason, GardenMode } from '../wave2/contracts'

export const MODE_KEY = 'bloom:garden-mode'

/**
 * Wave 3 policy change: reduced motion no longer forces 2D; the 3D world goes calm instead. Only no-WebGL, weak
 * hardware or an explicit 2D choice fall back. `reducedMotion`/'reduced-motion' stay in the frozen wave-2 types, unused.
 */
export function decideMode(i: CapabilityInput): CapabilityDecision {
  if (!i.webgl) return { mode: '2d', reason: 'no-webgl' }
  const low = (i.hardwareConcurrency !== undefined && i.hardwareConcurrency <= 2) ||
    (i.deviceMemory !== undefined && i.deviceMemory <= 2)
  if (low) return { mode: '2d', reason: 'low-end' }
  if (i.stored === '2d') return { mode: '2d', reason: 'user' }
  return { mode: '3d', reason: null }
}

const REASONS: Record<FallbackReason, string> = {
  'reduced-motion': 'Showing the calm 2D garden because your device asks for less motion.',
  'no-webgl': "Showing the 2D garden because this browser can't draw 3D graphics.",
  'low-end': 'Showing the 2D garden to keep things smooth on this device.',
  user: 'Showing the 2D garden, as you chose.',
}
export const reasonText = (r: FallbackReason | null): string | null => (r ? REASONS[r] : null)

/** Probe WebGL on a throwaway canvas and release the context straight away. */
export function detectWebgl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2') ?? document.createElement('canvas').getContext('webgl')
    if (!gl) return false
    ;(gl as WebGLRenderingContext).getExtension('WEBGL_lose_context')?.loseContext()
    return true
  } catch {
    return false
  }
}

export function readStoredMode(): GardenMode | null {
  try {
    const v = localStorage.getItem(MODE_KEY)
    return v === '2d' || v === '3d' ? v : null
  } catch {
    return null
  }
}

export function writeStoredMode(m: GardenMode): boolean {
  try {
    localStorage.setItem(MODE_KEY, m)
    return true
  } catch {
    return false
  }
}
