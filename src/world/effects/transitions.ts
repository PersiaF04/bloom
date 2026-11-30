import type { WorldModel } from '../contracts'

export type FxType = 'drop' | 'bloom' | 'wilt' | 'bounce'
export interface FxEvent { type: FxType; id: string; x: number; z: number }

/** Fires one event per real transition. The first update is hydration: it records history and stays silent. */
export function createTransitionTracker() {
  let hydrated = false
  const seen = new Set<string>()
  let selected: string | null = null
  const once = (key: string): boolean => (seen.has(key) ? false : (seen.add(key), true))
  return {
    update(m: Pick<WorldModel, 'plants' | 'active'>, selectedId: string | null): FxEvent[] {
      const out: FxEvent[] = []
      const fire = (type: FxType, id: string, x: number, z: number): void => {
        if (once(`${type}:${id}`) && hydrated) out.push({ type, id, x, z })
      }
      if (m.active) fire('drop', m.active.id, m.active.slot.x, m.active.slot.z)
      for (const p of m.plants) {
        if (p.kind === 'session') fire('bloom', p.id, p.slot.x, p.slot.z)
        else if (p.kind === 'attempt') fire('wilt', p.id, p.slot.x, p.slot.z)
      }
      const sel = m.plants.find((p) => p.id === selectedId)
      if (hydrated && sel && selectedId !== selected) out.push({ type: 'bounce', id: sel.id, x: sel.slot.x, z: sel.slot.z })
      selected = selectedId
      hydrated = true
      return out
    },
  }
}
