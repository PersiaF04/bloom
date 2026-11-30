import { Html } from '@react-three/drei'
import type { Placement, GardenSelection } from '../wave2/contracts'
import './pins.css'

export interface PinItem { id: string; label: number; wilted?: boolean }
export interface PlantPinsProps extends GardenSelection {
  /** Sessions (or wilted attempts) in the same order the SessionLog displays them. */
  items: { id: string; wilted?: boolean }[]
  placements: Placement[]
  /** Height of the pin above the ground (world units). */
  lift?: number
}

/** Pin numbers follow the displayed order (index + 1), exactly like SessionLog rows. */
export const numberPins = (items: { id: string; wilted?: boolean }[]): PinItem[] =>
  items.map((it, i) => ({ id: it.id, label: i + 1, wilted: it.wilted }))

export function PinButton({ pin, selected, onSelect }: { pin: PinItem; selected: boolean; onSelect: GardenSelection['onSelect'] }) {
  return (
    <button
      type="button"
      className={`pin${pin.wilted ? ' pin-wilt' : ''}`}
      data-pin={pin.label}
      data-id={pin.id}
      aria-pressed={selected}
      aria-label={`Plant ${pin.label}${pin.wilted ? ', wilted attempt' : ''}`}
      // Pointer selection must not steal focus from wherever the user is (e.g. the log).
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => onSelect(selected ? null : pin.id)}
    >
      <span aria-hidden="true">{pin.wilted ? `${pin.label}↓` : pin.label}</span>
    </button>
  )
}

/** Numbered coin pins anchored to each plant's stable placement; render inside <IslandScene>. */
export function PlantPins({ items, placements, selectedId, onSelect, lift = 1.2 }: PlantPinsProps) {
  const at = new Map(placements.map((p) => [p.sessionId, p]))
  return (
    <>
      {numberPins(items).map((pin) => {
        const p = at.get(pin.id)
        if (!p) return null
        return (
          <Html key={pin.id} position={[p.x, lift, p.z]} center zIndexRange={[20, 0]}>
            <PinButton pin={pin} selected={pin.id === selectedId} onSelect={onSelect} />
          </Html>
        )
      })}
    </>
  )
}
