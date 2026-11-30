import type { HTMLAttributes } from 'react'

export type PanelProps = HTMLAttributes<HTMLElement> & { tone?: 'card' | 'meadow' }

/** Both tones render the pale-leaf HUD panel; `tone` is kept so existing callers still compile. */
export function Panel({ tone = 'card', className = '', ...rest }: PanelProps) {
  return <section data-tone={tone} className={`panel ${className}`} {...rest} />
}
