import type { ButtonHTMLAttributes } from 'react'

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'quiet' }

const styles = {
  primary:
    'bg-coin text-on-coin border-3 border-on-coin font-display text-2xl tracking-wide shadow-[0_4px_0_var(--color-on-coin)] active:bg-coin-press active:translate-y-[3px] active:scale-[0.98] active:shadow-[0_1px_0_var(--color-on-coin)] [@media(hover:hover)]:hover:-translate-y-0.5 [@media(hover:hover)]:hover:shadow-[0_6px_0_var(--color-on-coin)]',
  quiet: 'bg-white text-ink border-2 border-rule font-medium',
}

export function Button({ variant = 'primary', type = 'button', className = '', ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={`rounded-m px-6 py-3 cursor-pointer transition-[transform,box-shadow,background-color] duration-150 ease-out disabled:opacity-60 disabled:cursor-not-allowed disabled:shadow-none disabled:translate-y-0 ${styles[variant]} ${className}`}
      {...rest}
    />
  )
}
