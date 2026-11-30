import type { ReplayControls, ReplayState } from '../contracts'

const STEPS = 1000
/** HUD scrubber. `disabled` (e.g. while recording) blocks every action; the native range gives arrow/Home/End keys. */
export function ReplayBar({ replay, disabled = false }: { replay: ReplayState & ReplayControls; disabled?: boolean }) {
  const { start, end, clock, playing, active } = replay
  const value = Math.round(((clock - start) / (end - start || 1)) * STEPS)
  return (
    <div data-testid="world-replay" role="group" aria-label="Time-lapse" className="flex items-center gap-2">
      <button type="button" disabled={disabled} aria-pressed={playing} onClick={playing ? replay.pause : replay.play}>
        {playing ? 'Pause' : 'Play'}
      </button>
      <input type="range" aria-label="Garden time-lapse" min={0} max={STEPS} step={10} value={value} disabled={disabled}
        aria-valuetext={new Date(clock).toLocaleDateString()}
        onChange={(e) => replay.seek(start + (Number(e.target.value) / STEPS) * (end - start))} />
      {active && <button type="button" disabled={disabled} onClick={replay.exit}>Today</button>}
    </div>
  )
}
