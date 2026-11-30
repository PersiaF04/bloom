import { useRef, useState, type ReactNode } from 'react'
import type { PlantSpec, TimerProps } from '../contracts'
import { Seedling } from '../plants/Seedling'
import { Button } from '../ui/Button'
import { Panel } from '../ui/Panel'

export interface FocusScreenProps extends TimerProps {
  spec: PlantSpec
  garden?: ReactNode
  debug?: boolean
}

const LENGTHS = [15, 25, 50]
const R = 54
const C = 2 * Math.PI * R

export function FocusScreen({ state, onStart, onCancel, spec, garden, debug = false }: FocusScreenProps) {
  const [minutes, setMinutes] = useState(25)
  const [wilted, setWilted] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const active = state.status === 'running' || state.status === 'paused'
  const total = Math.max(1, state.minutes * 60000)
  const progress = state.status === 'done' ? 1 : active ? Math.min(1, Math.max(0, state.elapsed / total)) : 0
  const left = Math.max(0, Math.ceil((total - state.elapsed) / 1000))
  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`
  const options = debug ? [1, ...LENGTHS] : LENGTHS

  // jsdom lacks showModal/close, so fall back to toggling `open`.
  const openDialog = () => (dialog.current?.showModal ? dialog.current.showModal() : dialog.current?.setAttribute('open', ''))
  const closeDialog = () => (dialog.current?.close ? dialog.current.close() : dialog.current?.removeAttribute('open'))
  const confirm = () => {
    closeDialog()
    setWilted(true)
    onCancel()
  }

  return (
    <main className="mx-auto max-w-xl p-6 text-center">
      <h1 className="text-2xl font-semibold">Focus</h1>
      <div className="relative mx-auto my-4 w-fit">
        <svg viewBox="0 0 120 120" width={260} height={260} aria-hidden="true" className="absolute inset-0">
          <circle cx="60" cy="60" r={R} fill="none" stroke="currentColor" strokeOpacity="0.15" strokeWidth="4" />
          <circle data-testid="ring" cx="60" cy="60" r={R} fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - progress)} transform="rotate(-90 60 60)" />
        </svg>
        <div className="p-[30px]">
          <Seedling spec={spec} size={200} progress={progress} wilted={wilted && !active} />
        </div>
      </div>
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
          <fieldset className="mb-4">
            <legend className="mb-2">Session length</legend>
            {options.map((m) => (
              <label key={m} className="mx-2 inline-flex items-center gap-1">
                <input type="radio" name="length" value={m} checked={minutes === m} onChange={() => setMinutes(m)} />
                {m} min{m === 1 ? ' (debug)' : ''}
              </label>
            ))}
          </fieldset>
          <Button className="text-xl px-10 py-4" onClick={() => { setWilted(false); onStart(minutes) }}>Start focusing</Button>
        </>
      )}
      <dialog ref={dialog} aria-labelledby="give-up-title" onCancel={() => closeDialog()}>
        <h2 id="give-up-title" className="font-semibold">Give up this session?</h2>
        <p>Your seedling will wilt.</p>
        <Button variant="quiet" autoFocus onClick={closeDialog}>Keep going</Button>
        <Button onClick={confirm}>Yes, give up</Button>
      </dialog>
      {garden && <Panel tone="meadow" className="mt-8" aria-label="Your garden">{garden}</Panel>}
    </main>
  )
}
