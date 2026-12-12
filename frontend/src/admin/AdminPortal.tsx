import clsx from 'clsx'
import { useCallback, useEffect, useRef, useState } from 'react'
import { apiClient } from '../api/client'
import logo from '../assets/logo.png'
import { Button, Icon, type IconName } from '../MsuPayroll'
import type { MockUser, Role } from '../auth/mockData'
import { DevUserSwitcher } from '../portal/shared/DevUserSwitcher'
import { Dashboard } from './Dashboard'
import {
  UserManagement,
  type DirectoryUser,
  type UserPreset,
} from './UserManagement'
import { PayrollConfiguration } from './PayrollConfiguration'
import { AuditLogs } from './AuditLogs'
import { MyAccount, profileFor } from '../account/MyAccount'
import { seedActivity, seedNotifications, seedUsers, formatDateTime, type Activity, type AdminUser } from './data'
import { Toasts, type ToastItem } from './ui'
import {
  PortalAccountMenu,
  PortalHeaderBell,
  PortalNotificationsPage,
  PortalPageHeader,
  ThemeToggle,
  useTheme,
  type PortalNoticeItem,
} from '../portal/shared/PortalUi'

export type Page = 'dashboard' | 'users' | 'payroll' | 'audit' | 'notifications' | 'account'

const nav: { page: Page; label: string; icon: IconName }[] = [
  { page: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
  { page: 'users', label: 'User Management', icon: 'users' },
  { page: 'payroll', label: 'Payroll Configuration', icon: 'sliders' },
  { page: 'audit', label: 'Audit Logs', icon: 'clipboard' },
  { page: 'notifications', label: 'Notifications', icon: 'bell' },
  { page: 'account', label: 'My Account', icon: 'user' },
]

export function AdminPortal({
  user,
  onSignOut,
  onSwitchUser,
}: {
  user: MockUser
  onSignOut: () => void
  onSwitchUser?: (user: MockUser, role: Role) => void
}) {
  const [dark, setDark] = useTheme()
  const [page, setPage] = useState<Page>('dashboard')
  const [drawer, setDrawer] = useState(() => window.innerWidth >= 1024)
  const [users] = useState<AdminUser[]>([])
  const [directoryUsers, setDirectoryUsers] = useState<DirectoryUser[]>([])
  const [activity, setActivity] = useState<Activity[]>([])
  const [preset, setPreset] = useState<UserPreset>({})
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [notifications, setNotifications] = useState<PortalNoticeItem[]>([])
  const first = useRef(true)
  const toastId = useRef(0)

  const fetchUsers = useCallback(async () => {
    try {
      const data = await apiClient.get<any[]>('/users')
      if (Array.isArray(data)) {
        const mapped: DirectoryUser[] = data.map((u, idx) => {
          let roleName = (u.roles && u.roles[0]) || u.role || 'Employee'
          if (roleName === 'System Administrator') roleName = 'Administrator'
          return {
            userId: u.accountId || `USR-${idx + 1}`,
            name: u.name || u.username,
            username: u.username,
            role: roleName,
            status: (u.status && u.status.toLowerCase() === 'active') ? 'Active' : 'Deactivated',
            employeeId: u.employeeId
              ? (String(u.employeeId).startsWith('EMP-')
                  ? u.employeeId
                  : `EMP-${String(u.employeeId).padStart(3, '0')}`)
              : null,
            bankAccountNumber: u.bankAccountNumber || undefined,
            payrollTypeIds: Array.isArray(u.payrollTypeIds) ? u.payrollTypeIds : undefined,
          }
        })
        setDirectoryUsers(mapped)
      }
    } catch (err) {
      console.warn('Failed to fetch users from database:', err)
    }
  }, [])

  useEffect(() => {
    fetchUsers()
  }, [fetchUsers])

  useEffect(() => {
    if (first.current) { first.current = false; return }
    document.getElementById('page-title')?.focus()
  }, [page])

  useEffect(() => {
    if (!drawer) return
    const key = (e: KeyboardEvent) => e.key === 'Escape' && window.innerWidth < 1024 && setDrawer(false)
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [drawer])

  const go = (p: Page, next: UserPreset = {}) => {
    setPreset(next)
    setPage(p)
    if (window.innerWidth < 1024) setDrawer(false)
  }

  const record = useCallback((action: string, target: string, toast: string) => {
    setActivity((a) => [{ id: `s${Date.now()}`, actor: user.name, action, target, at: new Date().toISOString(), simulated: true }, ...a])
    setToasts((t) => [...t, { id: ++toastId.current, text: toast }])
  }, [user.name])

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), [])

  const unreadCount = notifications.filter((n) => !n.read).length
  const markRead = (id: string) =>
    setNotifications((items) => items.map((n) => (n.id === id ? { ...n, read: true } : n)))
  const markAllRead = () =>
    setNotifications((items) => items.map((n) => ({ ...n, read: true })))

  return (
    <div className={dark ? 'dark' : undefined}>
      <div className="min-h-dvh bg-canvas text-text flex">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:z-[70] focus:top-3 focus:left-3 focus:rounded-control focus:bg-accent focus:text-on-accent focus:px-4 focus:py-2 focus:text-sm focus:font-semibold">
          Skip to main content
        </a>

        {drawer && (
          <div className="fixed inset-0 z-40 lg:static lg:inset-auto lg:z-auto lg:shrink-0">
            <div className="absolute inset-0 bg-deep/30 lg:hidden" onClick={() => setDrawer(false)} aria-hidden="true" />
            <aside aria-label="Menu" className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-surface flex flex-col pt-[env(safe-area-inset-top)] border-r border-border overflow-x-hidden lg:sticky lg:top-0 lg:h-dvh lg:w-64 lg:max-w-none">
              <div className="flex items-center gap-3 h-16 pl-5 pr-4 shrink-0 border-b border-border">
                <img src={logo} alt="Mindanao State University at Naawan seal" className="size-9 shrink-0" />
                <div className="min-w-0 leading-tight">
                  <p className="font-semibold">MSU–Naawan</p>
                  <p className="text-xs text-text-muted truncate">System Administrator portal</p>
                </div>
              </div>
              <div className="px-4 py-4 overflow-y-auto">
                <nav aria-label="System Administrator portal" className="grid gap-1">
                  {nav.map((n) => {
                    const active = n.page === page
                    return (
                      <button
                        key={n.page}
                        type="button"
                        onClick={() => go(n.page)}
                        aria-current={active ? 'page' : undefined}
                        className={clsx(
                          'flex items-center gap-3 min-h-11 py-1.5 px-3 rounded-control text-sm cursor-pointer transition-colors',
                          active ? 'bg-accent text-on-accent font-semibold' : 'text-text-muted hover:bg-info-soft hover:text-text font-medium',
                        )}
                      >
                        <Icon name={n.icon} size={20} className="shrink-0" />
                        <span className="flex-1 text-left">{n.label}</span>
                      </button>
                    )
                  })}
                </nav>
              </div>
              <div className="mt-auto">
                {onSwitchUser && (
                  <DevUserSwitcher
                    currentUsername={user.username}
                    currentRole="System Administrator"
                    onSwitch={onSwitchUser}
                  />
                )}
                <div className="border-t border-border px-5 py-4">
                  <p className="text-xs uppercase tracking-wider font-semibold text-text-muted">Access Level</p>
                  <p className="mt-1 text-sm font-semibold text-text">System Administrator</p>
                  <p className="text-xs text-text-muted truncate">{user.office}</p>
                </div>
                <div className="border-t border-border px-4 py-3">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={onSignOut}
                    className="min-h-11 w-full justify-start gap-3 rounded-control border-0 px-3 py-1.5 text-sm font-medium text-text-muted shadow-none hover:bg-info-soft hover:text-text"
                  >
                    <Icon name="logout" size={20} className="shrink-0" />
                    <span className="flex-1 text-left">Sign Out</span>
                  </Button>
                </div>
              </div>
            </aside>
          </div>
        )}

        <div className="flex-1 min-w-0 flex flex-col">
          <header className="sticky top-0 z-20 bg-surface/90 backdrop-blur border-b border-border pt-[env(safe-area-inset-top)]">
            <div className="h-16 px-3 sm:px-6 flex items-center gap-2">
              <button type="button" onClick={() => setDrawer((d) => !d)} aria-label={drawer ? 'Hide menu' : 'Show menu'} aria-expanded={drawer} className="size-10 grid place-items-center rounded-control text-text-muted hover:text-text hover:bg-info-soft cursor-pointer">
                <Icon name="menu" size={20} />
              </button>
              <p className="flex-1 min-w-0 text-sm sm:text-base font-semibold truncate text-text">
                System Administrator
                <span className="hidden sm:inline text-text-muted font-normal">
                  {' '}/ {nav.find((n) => n.page === page)?.label ?? 'Dashboard'}
                </span>
              </p>
              <PortalHeaderBell
                unreadCount={unreadCount}
                recent={notifications}
                onOpenAll={() => go('notifications')}
                onMarkAllRead={markAllRead}
              />
              <ThemeToggle dark={dark} onToggle={() => setDark((d) => !d)} />
              <PortalAccountMenu
                user={user}
                roleLabel="System Administrator"
                onMyAccount={() => go('account')}
                onSignOut={onSignOut}
              />
            </div>
          </header>

          <main id="main" className="flex-1 px-4 sm:px-6 lg:px-8 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            <div className={clsx('mx-auto w-full grid gap-6 transition-[max-width] duration-200', drawer ? 'max-w-6xl' : 'max-w-[96rem]')}>
              {page === 'dashboard' && <Dashboard users={users} activity={activity} onGo={go} />}
              {page === 'users' && (
                <UserManagement
                  key={JSON.stringify(preset)}
                  me={user.username}
                  directory={directoryUsers}
                  setDirectory={setDirectoryUsers}
                  record={record}
                  preset={preset}
                  onRefresh={fetchUsers}
                />
              )}
              {page === 'payroll' && (
                <PayrollConfiguration record={record} />
              )}
              {page === 'audit' && (
                <AuditLogs activity={activity} />
              )}
              {page === 'notifications' && (
                <PortalNotificationsPage
                  subtitle="System account alerts, security notices, and administrative workflow updates."
                  items={notifications}
                  onMarkRead={markRead}
                  onMarkAllRead={markAllRead}
                />
              )}
              {page === 'account' && (
                <div className="grid gap-6">
                  <PortalPageHeader
                    title="My Account"
                    subtitle="Manage your personal information, official profile details, and account security."
                  />
                  <MyAccount
                    hideHeading
                    profile={profileFor(user, 'System Administrator')}
                    lastSignIn={formatDateTime('2026-10-26T08:12:00')}
                    onAudit={record}
                  />
                </div>
              )}
            </div>
          </main>
        </div>
      </div>
      <Toasts items={toasts} onDismiss={dismiss} />
    </div>
  )
}
