import { useRef, useState, type ReactNode } from 'react'
import type { PlantSpec, TimerProps } from '../contracts'
import { Seedling } from '../plants/Seedling'
import { Button } from '../ui/Button'
import './tray.css'

export interface FocusScreenProps extends TimerProps {
  spec: PlantSpec
  garden?: ReactNode
  debug?: boolean
  /** Embedded over the 3D world: no main landmark, no standalone pot, adds task input and progress bar. */
  embedded?: boolean
  /** Real phase duration in ms (debug phases are not minutes*60000); defaults to state.minutes. */
  durationMs?: number
  onTaskChange?: (task: string) => void
}

const PACKETS = [{ m: 15, plant: 'flower' }, { m: 25, plant: 'bush' }, { m: 50, plant: 'tree' }]
const R = 54
const C = 2 * Math.PI * R

export function FocusScreen({ state, onStart, onCancel, spec, garden, debug = false, embedded = false, durationMs, onTaskChange }: FocusScreenProps) {
  const [task, setTask] = useState('')
  const [minutes, setMinutes] = useState(25)
  const [wilted, setWilted] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const active = state.status === 'running' || state.status === 'paused'
  const total = Math.max(1, durationMs ?? state.minutes * 60000)
  const progress = state.status === 'done' ? 1 : active ? Math.min(1, Math.max(0, state.elapsed / total)) : 0
  const left = Math.max(0, Math.ceil((total - state.elapsed) / 1000))
  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`
  const options = debug ? [{ m: 1, plant: 'test' }, ...PACKETS] : PACKETS

  // jsdom lacks showModal/close, so fall back to toggling `open`.
  const openDialog = () => (dialog.current?.showModal ? dialog.current.showModal() : dialog.current?.setAttribute('open', ''))
  const closeDialog = () => (dialog.current?.close ? dialog.current.close() : dialog.current?.removeAttribute('open'))
  const confirm = () => {
    closeDialog()
    setWilted(true)
    onCancel()
  }

  const Root = embedded ? 'div' : 'main'
  const Heading = embedded ? 'h2' : 'h1'
  return (
    <Root className={embedded ? 'tray-embedded text-center' : 'mx-auto max-w-xl p-6 text-center'} data-embedded={embedded || undefined}>
      <Heading className="text-2xl font-semibold">Focus</Heading>
      <p className="text-ink-2">Pick a seed packet, then focus until it has grown. Longer sessions grow bigger plants.</p>
      {garden && <section aria-label="Your garden" className="my-4">{garden}</section>}
      {embedded && (
        <div role="progressbar" aria-label="Session progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} className="tray-bar">
          <span style={{ width: `${progress * 100}%` }} />
        </div>
      )}
      {!embedded && <div className="relative mx-auto my-4 w-fit">
        <svg viewBox="0 0 120 120" width={260} height={260} aria-hidden="true" className="absolute inset-0">
          <circle cx="60" cy="60" r={R} fill="none" stroke="currentColor" strokeOpacity="0.15" strokeWidth="4" />
          <circle data-testid="ring" cx="60" cy="60" r={R} fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - progress)} transform="rotate(-90 60 60)" />
        </svg>
        <div className="p-[30px]">
          <Seedling spec={spec} size={200} progress={progress} wilted={wilted && !active} />
        </div>
      </div>}
      <p role="status" className="mb-4 text-lg">
        {active
          ? `${clock} left`
          : state.status === 'done'
            ? 'Well done! Your plant has joined the garden.'
            : wilted
              ? 'Your seedling wilted. Try again when you are ready.'
              : 'Pick a length and start growing.'}
      </p>
      {active ? (
        <Button variant="quiet" onClick={openDialog}>Give up</Button>
      ) : (
        <>
          {embedded && (
            <label className="tray-task">
              <span>What are you working on?</span>
              <input type="text" value={task} maxLength={80} placeholder="Focus session" onChange={(e) => { setTask(e.target.value); onTaskChange?.(e.target.value) }} />
            </label>
          )}
          <fieldset className="packets">
            <legend>Seed packet</legend>
            {options.map(({ m, plant }) => (
              <div key={m} className="packet">
                <label>
                  <input type="radio" name="length" value={m} checked={minutes === m} onChange={() => setMinutes(m)} />
                  <span>{m} min{m === 1 ? ' (debug)' : ''}</span>
                </label>
                <small>{plant}</small>
              </div>
            ))}
          </fieldset>
          <Button className="go" onClick={() => { setWilted(false); if (embedded) (onStart as (m: number, t?: string) => void)(minutes, task)
            else onStart(minutes) }}>Start focusing</Button>
        </>
      )}
      <dialog ref={dialog} aria-labelledby="give-up-title" onCancel={() => closeDialog()}>
        <h2 id="give-up-title" className="font-semibold">Give up this session?</h2>
        <p>Your seedling will wilt.</p>
        <Button variant="quiet" autoFocus onClick={closeDialog}>Keep going</Button>
        <Button onClick={confirm}>Yes, give up</Button>
      </dialog>
    </Root>
  )
}
