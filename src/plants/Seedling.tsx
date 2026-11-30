import type { PlantSpec } from '../contracts'

export interface SeedlingProps {
  spec: PlantSpec
  size?: number
  /** 0 (bare soil) to 1 (fully grown). */
  progress?: number
  wilted?: boolean
  label?: string
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0))

/** Self-contained SVG (no remote assets, no CSS), safe to serialize into the PNG card. */
export function Seedling({ spec, size = 200, progress = 1, wilted = false, label }: SeedlingProps) {
  const p = clamp01(progress)
  const stage = wilted ? 'wilted' : p >= 1 ? 'mature' : p > 0 ? 'sprouting' : 'planted'
  const sat = wilted ? 15 : 60
  const leaf = wilted ? 'hsl(40 20% 45%)' : 'hsl(140 40% 40%)'
  const petal = `hsl(${wilted ? 40 : spec.hue} ${sat}% 65%)`
  const stems = Math.max(1, spec.stems)
  const stemH = Math.min(75, spec.height * 0.7) * p
  const text = label ?? `Plant, ${stage}: ${spec.minutes} minute focus, ${stems} ${stems === 1 ? 'stem' : 'stems'}`
  const items = Array.from({ length: stems }, (_, i) => {
    const t = stems === 1 ? 0 : i / (stems - 1) - 0.5
    const h = stemH * (1 - Math.abs(t) * 0.4)
    const x = 100 + t * 50
    const droop = wilted ? (t >= 0 ? 1 : -1) * h * 0.5 : t * 10
    return { x, tipX: x + droop, tipY: 146 - (wilted ? h * 0.6 : h) }
  })
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 200 200"
      width={size}
      height={size}
      role="img"
      aria-label={text}
      data-stage={stage}
    >
      <path d="M60 150h80l-8 40H68z" fill="hsl(18 55% 55%)" />
      <rect x="55" y="144" width="90" height="10" rx="3" fill="hsl(18 50% 48%)" />
      {items.map((s, i) => (
        <g key={i} data-part="stem">
          {p > 0 && (
            <>
              <path d={`M${s.x} 146Q${s.x} ${(146 + s.tipY) / 2} ${s.tipX} ${s.tipY}`} stroke={leaf} strokeWidth="3" fill="none" strokeLinecap="round" />
              <ellipse cx={s.tipX} cy={s.tipY + 4} rx={4 + 6 * p} ry={2 + 3 * p} fill={leaf} transform={`rotate(${wilted ? 50 : -25} ${s.tipX} ${s.tipY})`} />
            </>
          )}
          {p >= 1 &&
            !wilted &&
            Array.from({ length: spec.petals }, (_, k) => (
              <ellipse key={k} data-part="petal" cx={s.tipX} cy={s.tipY - 7} rx="3" ry="7" fill={petal} transform={`rotate(${(360 / spec.petals) * k} ${s.tipX} ${s.tipY})`} />
            ))}
        </g>
      ))}
    </svg>
  )
}
