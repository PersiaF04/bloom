import { Html } from '@react-three/drei'
import type { WorldPlant } from '../contracts'
import { PlantCard } from './PlantCard'

/** Only the selected plant gets an HTML overlay, anchored above its slot in world space (never one per plant). */
export function SelectedPlantCard({ plants, selectedId, onClose }: { plants: WorldPlant[]; selectedId: string | null; onClose: () => void }) {
  const plant = selectedId ? plants.find((p) => p.id === selectedId) : undefined
  if (!plant) return null
  return (
    <Html position={[plant.slot.x, 1.4 * plant.growth.scale + 0.4, plant.slot.z]} center zIndexRange={[20, 0]}>
      <PlantCard plant={plant} onClose={onClose} />
    </Html>
  )
}
