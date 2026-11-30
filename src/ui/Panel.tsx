import type { HTMLAttributes } from 'react'

export type PanelProps = HTMLAttributes<HTMLElement> & { tone?: 'card' | 'meadow' }

export function Panel({ tone = 'card', className = '', ...rest }: PanelProps) {
  return <section className={`${tone} ${className}`} {...rest} />
}
