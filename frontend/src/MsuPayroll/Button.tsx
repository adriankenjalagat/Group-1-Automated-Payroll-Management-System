import clsx from 'clsx'
import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'link'
  loading?: boolean
  fullWidth?: boolean
  children: ReactNode
}

const styles = {
  primary:
    'bg-accent hover:bg-accent-hover text-on-accent font-semibold h-10 px-4.5 rounded-control transition-all shadow-[0_1px_2px_rgb(15_35_66/0.18),inset_0_1px_0_rgb(255_255_255/0.14)] hover:shadow-[0_3px_8px_rgb(15_35_66/0.22)] active:translate-y-px',
  secondary:
    'bg-surface text-text border border-border-strong hover:border-primary/40 hover:bg-info-soft/70 font-medium h-10 px-4 rounded-control transition-all shadow-[0_1px_2px_rgb(15_35_66/0.04)]',
  link: 'text-primary hover:text-primary-hover hover:underline underline-offset-4 font-semibold px-1 py-1 rounded-control cursor-pointer',
}

export function Button({ variant = 'primary', loading, fullWidth, disabled, className, children, ...rest }: Props) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={clsx(
        'inline-flex items-center justify-center gap-2 text-sm transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed',
        styles[variant],
        fullWidth && 'w-full',
        className,
      )}
    >
      {loading && (
        <span className="size-4 rounded-full border-2 border-current border-t-transparent animate-spin" aria-hidden="true" />
      )}
      {children}
    </button>
  )
}
