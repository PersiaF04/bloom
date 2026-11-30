/// <reference types="vite-plugin-pwa/client" />
import { registerSW } from 'virtual:pwa-register'

export interface PwaState { updateReady: boolean; offlineReady: boolean }
type Listener = (s: PwaState) => void

const listeners = new Set<Listener>()
let state: PwaState = { updateReady: false, offlineReady: false }
let applyUpdate: ((reload?: boolean) => Promise<void>) | null = null

function set(patch: Partial<PwaState>) {
  state = { ...state, ...patch }
  listeners.forEach((l) => l(state))
}

export const getPwaState = () => state
export function subscribePwa(l: Listener) { listeners.add(l); return () => listeners.delete(l) }

/** Registers the service worker in production builds only; dev stays unregistered. */
export function registerPwa(enabled: boolean = import.meta.env.PROD && 'serviceWorker' in navigator): boolean {
  if (!enabled) return false
  applyUpdate = registerSW({
    onNeedRefresh: () => set({ updateReady: true }),
    onOfflineReady: () => set({ offlineReady: true }),
  })
  return true
}

/** Activates a waiting worker and reloads, but never while a focus session is active. */
export async function applyPendingUpdate(focusActive: boolean): Promise<boolean> {
  if (focusActive || !state.updateReady || !applyUpdate) return false
  await applyUpdate(true)
  return true
}

export function resetPwaForTest() { state = { updateReady: false, offlineReady: false }; applyUpdate = null; listeners.clear() }
