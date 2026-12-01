import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { TOUR_STEPS, clampStep, isTourDismissed, setTourDismissed } from './tour'

/** Dismissible 3-step coach mark. `replayKey` changes to replay it; focus returns to the opener on close. */
export function useTour() {
  const [open, setOpen] = useState(() => !isTourDismissed())
  const [step, setStep] = useState(0)
  const opener = useRef<HTMLElement | null>(null)
  const replay = () => { opener.current = document.activeElement as HTMLElement | null; setTourDismissed(false); setStep(0); setOpen(true) }
  const dismiss = () => { setTourDismissed(true); setOpen(false); opener.current?.focus() }
  return { open, step, setStep, replay, dismiss }
}

export function CoachMark({ tour }: { tour: ReturnType<typeof useTour> }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { if (tour.open) ref.current?.focus({ preventScroll: true }) }, [tour.open])
  useLayoutEffect(() => { // publish the card's height as --coach-h on its container, so HUD panels can make room for it
    const el = ref.current, host = el?.parentElement
    if (!el || !host) return
    const set = () => host.style.setProperty('--coach-h', `${Math.ceil(el.getBoundingClientRect().height)}px`)
    set()
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(set)
    ro?.observe(el)
    return () => { ro?.disconnect(); host.style.removeProperty('--coach-h') }
  }, [tour.open])
  if (!tour.open) return null
  const s = TOUR_STEPS[tour.step], last = tour.step === TOUR_STEPS.length - 1
  return (
    <div ref={ref} tabIndex={-1} role="dialog" aria-label="Quick tour" data-testid="coach-mark"
      onKeyDown={(e) => { if (e.key === 'Escape') tour.dismiss() }}>
      <p>Step {tour.step + 1} of {TOUR_STEPS.length}</p>
      <h2>{s.title}</h2>
      <p>{s.body}</p>
      {tour.step > 0 && <button type="button" onClick={() => tour.setStep(clampStep(tour.step, -1))}>Back</button>}
      <button type="button" onClick={last ? tour.dismiss : () => tour.setStep(clampStep(tour.step, 1))}>{last ? 'Done' : 'Next'}</button>
      {!last && <button type="button" onClick={tour.dismiss}>Skip</button>}
    </div>
  )
}

export function ReplayTourButton({ onClick }: { onClick: () => void }) {
  return <button type="button" onClick={onClick}>Replay tour</button>
}
