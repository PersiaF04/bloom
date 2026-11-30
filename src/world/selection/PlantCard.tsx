import { useEffect, useRef } from 'react'
import type { WorldPlant } from '../contracts'

const STAGE_LABEL = { seed: 'Seed', seedling: 'Seedling', young: 'Young plant', mature: 'Mature', wilted: 'Wilted' } as const
export const formatPlantDate = (at: number): string =>
  new Date(at).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })

export interface PlantCardProps { plant: WorldPlant; onClose: () => void }

/** Plain card for the one selected plant; Escape or Close dismisses. Positioned by SelectedPlantCard. */
export function PlantCard({ plant, onClose }: PlantCardProps) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { ref.current?.focus({ preventScroll: true }) }, [plant.id])
  return (
    <div
      ref={ref} role="dialog" aria-label={`Plant: ${plant.task}`} tabIndex={-1} className="plant-card"
      onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }}
    >
      <h3>{plant.task}</h3>
      <dl>
        <dt>Date</dt><dd>{formatPlantDate(plant.at)}</dd>
        <dt>Length</dt><dd>{plant.minutes} min</dd>
        <dt>Growth</dt><dd>{STAGE_LABEL[plant.growth.stage]}</dd>
      </dl>
      <button type="button" onClick={onClose}>Close</button>
    </div>
  )
}
