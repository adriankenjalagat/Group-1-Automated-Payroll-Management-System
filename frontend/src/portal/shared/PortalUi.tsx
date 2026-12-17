import clsx from "clsx"
import { useEffect, useState, type ReactNode } from "react"
import { Button, Icon, StatusBadge, type IconName } from "../../MsuPayroll"
import { Avatar, Modal, usePopover } from "../../admin/ui"
import { ChangePassword } from "../../account/MyAccount"
import type { MockUser } from "../../auth/mockData"

export function useTheme() {
  const [dark, setDark] = useState(() => {
    const saved = localStorage.getItem("msu-theme")
    return saved
      ? saved === "dark"
      : window.matchMedia("(prefers-color-scheme: dark)").matches
  })
  useEffect(() => {
    localStorage.setItem("msu-theme", dark ? "dark" : "light")
  }, [dark])
  return [dark, setDark] as const
}

export function ThemeToggle({
  dark,
  onToggle,
}: {
  dark: boolean
  onToggle: () => void
}) {
  const layer =
    "absolute inset-0 grid place-items-center transition-[opacity,filter,scale] duration-300 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none"
  const on = "scale-100 opacity-100 blur-0"
  const off = "scale-[0.25] opacity-0 blur-[4px]"
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={dark}
      aria-label="Dark mode"
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      className="relative size-10 rounded-control text-text-muted hover:text-text hover:bg-info-soft cursor-pointer transition-colors"
    >
      <span className={clsx(layer, dark ? off : on)}>
        <Icon name="sun" size={19} />
      </span>
      <span className={clsx(layer, dark ? on : off)}>
        <Icon name="moon" size={19} />
      </span>
    </button>
  )
}

function readCachedPhoto(username?: string): string | undefined {
  if (!username || typeof window === 'undefined') return undefined
  try {
    return localStorage.getItem(`msu_profile_photo_${username}`) || undefined
  } catch {
    return undefined
  }
}

export function PortalAccountMenu({
  user,
  roleLabel,
  onMyAccount,
  onSignOut,
}: {
  user: MockUser
  roleLabel: string
  onMyAccount: () => void
  onSignOut: () => void
}) {
  const { open, setOpen, ref } = usePopover()
  const [changePasswordOpen, setChangePasswordOpen] = useState(false)
  const [photoUrl, setPhotoUrl] = useState<string | undefined>(
    () => user.profilePhoto || readCachedPhoto(user.username),
  )

  useEffect(() => {
    setPhotoUrl(user.profilePhoto || readCachedPhoto(user.username))
  }, [user.profilePhoto, user.username])

  useEffect(() => {
    const sync = () => {
      setPhotoUrl(readCachedPhoto(user.username) || user.profilePhoto)
    }
    window.addEventListener('msu-user-updated', sync)
    return () => window.removeEventListener('msu-user-updated', sync)
  }, [user.username, user.profilePhoto])

  return (
    <>
      <div ref={ref} className="relative">
        <button
          type="button"
          data-trigger
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-label={`Account menu for ${user.name}`}
          className="flex items-center gap-2 h-10 pl-1 pr-2 rounded-control hover:bg-info-soft cursor-pointer transition-colors"
        >
          <Avatar name={user.name} src={photoUrl} />
          <span className="hidden md:block text-sm font-medium max-w-40 truncate">
            {user.name}
          </span>
          <Icon name="chevronDown" size={16} className="text-text-muted" />
        </button>
        {open && (
          <div className="elevate absolute right-0 mt-2 w-64 max-w-[calc(100vw-1.5rem)] rounded-card bg-surface p-2 z-30">
            <div className="px-3 py-2.5">
              <p className="text-sm font-semibold">{user.name}</p>
              <p className="text-xs text-text-muted break-all">{user.email}</p>
              <p className="text-xs text-text-muted mt-1">{roleLabel}</p>
            </div>
            <div className="border-t border-border my-1" />
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                onMyAccount()
              }}
              className="w-full flex items-center gap-3 h-10 px-3 rounded-control text-sm font-medium hover:bg-info-soft cursor-pointer transition-colors"
            >
              <Icon name="user" size={17} /> My Account
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                setChangePasswordOpen(true)
              }}
              className="w-full flex items-center gap-3 h-10 px-3 rounded-control text-sm font-medium hover:bg-info-soft cursor-pointer transition-colors"
            >
              <Icon name="key" size={17} /> Change Password
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="w-full flex items-center gap-3 h-10 px-3 rounded-control text-sm font-medium hover:bg-info-soft cursor-pointer transition-colors"
            >
              <Icon name="logout" size={17} /> Sign Out
            </button>
          </div>
        )}
      </div>
      {changePasswordOpen && (
        <Modal
          title="Change Password"
          onClose={() => setChangePasswordOpen(false)}
        >
          <p className="text-sm text-text-muted -mt-2 mb-4">
            Change the password you use to sign in. Nobody, including
            administrators, can see it.
          </p>
          <ChangePassword onCancel={() => setChangePasswordOpen(false)} />
        </Modal>
      )}
    </>
  )
}

export type PortalNoticeItem = {
  id: string
  title: string
  description: string
  createdAt: string
  read: boolean
  category?: string
  actionLabel?: string
  onAction?: () => void
}

export function PortalHeaderBell({
  unreadCount,
  recent = [],
  onOpenAll,
  onMarkAllRead,
}: {
  unreadCount: number
  recent?: PortalNoticeItem[]
  onOpenAll: () => void
  onMarkAllRead?: () => void
}) {
  const { open, setOpen, ref } = usePopover()
  const badgeText = unreadCount > 9 ? "9+" : String(unreadCount)

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        data-trigger
        onClick={() => (recent.length > 0 || onMarkAllRead ? setOpen(!open) : onOpenAll())}
        aria-expanded={recent.length > 0 || onMarkAllRead ? open : undefined}
        aria-label={
          unreadCount > 0
            ? `Notifications, ${unreadCount} unread`
            : "Notifications"
        }
        title="Notifications"
        className="relative size-10 grid place-items-center rounded-control text-text-muted hover:text-text hover:bg-info-soft cursor-pointer transition-colors"
      >
        <Icon name="bell" size={19} />
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute top-1 right-1 min-w-4 h-4 px-1 rounded-full bg-danger text-white text-[0.625rem] font-bold grid place-items-center tabular-nums ring-2 ring-surface"
          >
            {badgeText}
          </span>
        )}
      </button>
      {open && (
        <div className="elevate absolute right-0 mt-2 w-[22rem] max-w-[calc(100vw-1.5rem)] rounded-card bg-surface p-4 z-30">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-sm font-semibold">Notifications</h2>
            {unreadCount > 0 && onMarkAllRead && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="text-xs font-medium text-primary hover:underline underline-offset-4 cursor-pointer"
              >
                Mark all as read
              </button>
            )}
          </div>
          {recent.length === 0 ? (
            <div className="py-6 text-center">
              <p className="text-sm font-medium">You are all caught up</p>
              <p className="text-xs text-text-muted mt-1">
                New workflow handoffs and status updates will appear here.
              </p>
            </div>
          ) : (
            <ul className="grid gap-2 max-h-72 overflow-y-auto">
              {recent.slice(0, 5).map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false)
                      if (item.onAction) item.onAction()
                      else onOpenAll()
                    }}
                    className={clsx(
                      "w-full text-left rounded-control p-2.5 transition-colors cursor-pointer",
                      item.read
                        ? "hover:bg-canvas"
                        : "bg-info-soft/60 hover:bg-info-soft",
                    )}
                  >
                    <div className="flex items-start gap-2">
                      {!item.read && (
                        <span
                          aria-hidden="true"
                          className="mt-1.5 size-2 rounded-full bg-primary shrink-0"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium leading-snug text-text">
                          {item.title}
                        </p>
                        <p className="text-xs text-text-muted mt-0.5 line-clamp-2">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="border-t border-border mt-3 pt-2.5">
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                onOpenAll()
              }}
              className="w-full text-center text-xs font-semibold text-primary hover:underline underline-offset-4 py-1 cursor-pointer"
            >
              View all notifications
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export function PortalPageHeader({
  title,
  subtitle,
  eyebrow,
  action,
}: {
  title: string
  subtitle?: string
  eyebrow?: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border/80 pb-5">
      <div className="min-w-0 flex-1">
        <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.09em] text-gold mb-1.5">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-gold" aria-hidden="true" />
          {eyebrow ?? "MSU–Naawan · Payroll Management"}
        </p>
        <h1
          id="page-title"
          tabIndex={-1}
          className="text-2xl sm:text-[1.75rem] font-bold tracking-tight leading-tight text-text focus:outline-none"
        >
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-text-muted">
            {subtitle}
          </p>
        )}
      </div>
      {action && <div className="shrink-0 flex flex-wrap items-center gap-2">{action}</div>}
    </div>
  )
}

export function PortalSectionHeader({
  title,
  subtitle,
  action,
}: {
  title: string
  subtitle?: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-base sm:text-lg font-semibold text-text">
          {title}
        </h2>
        {subtitle && (
          <p className="mt-0.5 text-sm text-text-muted">{subtitle}</p>
        )}
      </div>
      {action && <div className="shrink-0 flex items-center gap-2">{action}</div>}
    </div>
  )
}

export function PortalStatCard({
  label,
  value,
  note,
  icon,
  tone = "info",
  onClick,
}: {
  label: string
  value: string | number
  note?: string
  icon?: IconName
  tone?: "info" | "success" | "warning" | "danger"
  onClick?: () => void
}) {
  const iconTone = {
    info: "bg-info-soft text-primary",
    success: "bg-success-soft text-success",
    warning: "bg-warning-soft text-warning",
    danger: "bg-danger-soft text-danger",
  }[tone]

  const content = (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">
          {label}
        </p>
        <p className="mt-2 text-2xl sm:text-3xl font-semibold tabular-nums text-text">
          {value}
        </p>
        {note && <p className="mt-1 text-xs text-text-muted">{note}</p>}
      </div>
      {icon && (
        <span
          className={clsx(
            "size-10 rounded-control grid place-items-center shrink-0",
            iconTone,
          )}
          aria-hidden="true"
        >
          <Icon name={icon} size={19} />
        </span>
      )}
    </div>
  )

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="msu-kpi-card rounded-card bg-surface p-5 text-left hover:-translate-y-0.5 cursor-pointer w-full"
      >
        {content}
      </button>
    )
  }

  return (
    <div className="msu-kpi-card rounded-card bg-surface p-5">{content}</div>
  )
}

export function PortalTabBar<T extends string>({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: { id: T; label: string; count?: number }[]
  value: T
  onChange: (id: T) => void
  label: string
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="inline-flex flex-wrap gap-1 rounded-control bg-canvas border border-border p-1"
    >
      {tabs.map((tab) => {
        const active = tab.id === value
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={clsx(
              "inline-flex items-center gap-2 min-h-9 px-3.5 py-1.5 rounded-[0.45rem] text-sm transition-colors cursor-pointer",
              active
                ? "bg-accent text-on-accent font-semibold shadow-xs"
                : "text-text-muted hover:text-text hover:bg-surface/70 font-medium",
            )}
          >
            <span>{tab.label}</span>
            {typeof tab.count === "number" && (
              <span
                className={clsx(
                  "rounded-full px-1.5 py-0.5 text-xs tabular-nums",
                  active
                    ? "bg-on-accent/15 text-on-accent"
                    : "bg-surface text-text-muted",
                )}
              >
                {tab.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

function formatNoticeDate(iso: string) {
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return iso
  return parsed.toLocaleString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  })
}

export function PortalNotificationsPage({
  title = "Notifications",
  subtitle,
  items,
  onMarkRead,
  onMarkAllRead,
}: {
  title?: string
  subtitle: string
  items: PortalNoticeItem[]
  onMarkRead: (id: string) => void
  onMarkAllRead: () => void
}) {
  const [filter, setFilter] = useState<"all" | "unread" | "read">("all")
  const unreadCount = items.filter((i) => !i.read).length
  const readCount = items.length - unreadCount

  const filtered = items.filter((item) => {
    if (filter === "unread") return !item.read
    if (filter === "read") return item.read
    return true
  })

  return (
    <div className="grid gap-6">
      <PortalPageHeader
        title={title}
        subtitle={subtitle}
        action={
          unreadCount > 0 ? (
            <Button
              type="button"
              variant="secondary"
              onClick={onMarkAllRead}
              className="h-10! px-4!"
            >
              Mark all as read
            </Button>
          ) : undefined
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <PortalTabBar
          label="Filter notifications"
          value={filter}
          onChange={setFilter}
          tabs={[
            { id: "all", label: "All", count: items.length },
            { id: "unread", label: "Unread", count: unreadCount },
            { id: "read", label: "Read", count: readCount },
          ]}
        />
        {unreadCount > 0 && (
          <StatusBadge tone="info" icon="bell">
            {unreadCount} unread
          </StatusBadge>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="elevate rounded-card bg-surface p-8 text-center">
          <div className="mx-auto size-12 rounded-full bg-info-soft text-primary grid place-items-center mb-3">
            <Icon name="bell" size={22} />
          </div>
          <p className="text-base font-semibold text-text">
            {filter === "unread"
              ? "No unread notifications"
              : filter === "read"
                ? "No read notifications yet"
                : "You are all caught up"}
          </p>
          <p className="mt-1 text-sm text-text-muted">
            Updates from upstream and downstream offices in the payroll process will appear here.
          </p>
        </div>
      ) : (
        <ul className="grid gap-3">
          {filtered.map((item) => (
            <li
              key={item.id}
              className={clsx(
                "elevate rounded-card bg-surface p-4 sm:p-5 flex flex-wrap items-start justify-between gap-4 border",
                item.read ? "border-transparent" : "border-primary/25",
              )}
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <span
                  className={clsx(
                    "mt-0.5 size-9 rounded-control grid place-items-center shrink-0",
                    item.read
                      ? "bg-canvas text-text-muted"
                      : "bg-info-soft text-primary",
                  )}
                  aria-hidden="true"
                >
                  <Icon name="bell" size={17} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-text">
                      {item.title}
                    </p>
                    {!item.read && (
                      <span className="rounded-full bg-primary/15 text-primary px-2 py-0.5 text-[0.6875rem] font-semibold">
                        New
                      </span>
                    )}
                    {item.category && (
                      <span className="rounded-full bg-canvas border border-border px-2 py-0.5 text-[0.6875rem] font-medium text-text-muted">
                        {item.category}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-text-muted leading-relaxed">
                    {item.description}
                  </p>
                  <p className="mt-2 text-xs text-text-muted">
                    {formatNoticeDate(item.createdAt)}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {!item.read && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => onMarkRead(item.id)}
                    className="h-9! px-3.5! text-xs!"
                  >
                    Mark as read
                  </Button>
                )}
                {item.onAction && (
                  <Button
                    type="button"
                    variant="primary"
                    onClick={() => {
                      if (!item.read) onMarkRead(item.id)
                      item.onAction?.()
                    }}
                    className="h-9! px-3.5! text-xs!"
                  >
                    {item.actionLabel ?? "Open"}
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
