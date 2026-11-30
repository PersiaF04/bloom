import { useCallback } from 'react'
import type { GardenProps } from '../contracts'
import { useWorld } from '../world/context'
import { ShareScreen } from './ShareScreen'

export interface WorldShareProps extends GardenProps { firstRun?: boolean; onBack?: () => void }

/** Shares the 3D home view: captures through the live world handle (camera and replay are restored by it). */
export function WorldShare({ sessions, firstRun, onBack }: WorldShareProps) {
  const { handle } = useWorld()
  const capture = useCallback(() => {
    const h = handle.current
    return h ? h.capturePng() : Promise.reject(new Error('The world is still loading. Try again in a moment.'))
  }, [handle])
  if (!handle.current) {
    // No live world (2D fallback or first frame pending): keep the 2D card export.
    return <ShareScreen sessions={sessions} firstRun={firstRun} onBack={onBack} />
  }
  return <ShareScreen sessions={sessions} firstRun={firstRun} onBack={onBack} capture={capture} />
}
