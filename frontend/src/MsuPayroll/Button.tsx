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
    'bg-accent hover:bg-accent-hover text-on-accent font-medium h-10 px-4 rounded-control transition-colors shadow-xs active:translate-y-px',
  secondary:
    'bg-surface text-text border border-border-strong hover:bg-info-soft font-medium h-10 px-4 rounded-control transition-colors',
  link: 'text-primary hover:underline font-medium px-1 py-1 rounded-control cursor-pointer',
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
