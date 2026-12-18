import clsx from 'clsx'
import type { ReactNode } from 'react'
import { Icon, type IconName } from './Icons'

type Tone = 'danger' | 'warning' | 'success' | 'info'

const tones: Record<Tone, { box: string; bar: string; icon: IconName; label: string }> = {
  danger: { box: 'bg-danger-soft text-danger border-danger/25', bar: 'border-l-danger', icon: 'alert', label: 'Error' },
  warning: { box: 'bg-warning-soft text-warning border-warning/30', bar: 'border-l-warning', icon: 'clock', label: 'Notice' },
  success: { box: 'bg-success-soft text-success border-success/25', bar: 'border-l-success', icon: 'check', label: 'Success' },
  info: { box: 'bg-info-soft text-primary border-primary/20', bar: 'border-l-primary', icon: 'info', label: 'Note' },
}

export function Alert({ tone = 'info', title, children }: { tone?: Tone; title?: string; children: ReactNode }) {
  const t = tones[tone]
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={clsx('flex gap-3 rounded-control border border-l-4 px-4 py-3.5 text-sm shadow-[0_1px_2px_rgb(15_35_66/0.04)]', t.box, t.bar)}>
      <Icon name={t.icon} size={18} className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">
        {title && (
          <p className="font-semibold tracking-tight">
            <span className="sr-only">{t.label}: </span>
            {title}
          </p>
        )}
        <div className={clsx('text-text leading-relaxed', title && 'mt-0.5')}>{children}</div>
      </div>
    </div>
  )
}

export function StatusBadge({ tone, icon, children }: { tone: Tone; icon: IconName; children: ReactNode }) {
  return (
    <span className={clsx('inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-tight', tones[tone].box)}>
      <Icon name={icon} size={12} className="shrink-0" /> {children}
    </span>
  )
}

export function StatusMark({ tone, icon }: { tone: Tone; icon: IconName }) {
  return (
    <div className={clsx('size-16 rounded-full grid place-items-center border-2', tones[tone].box)}>
      <Icon name={icon} size={30} />
    </div>
  )
}
