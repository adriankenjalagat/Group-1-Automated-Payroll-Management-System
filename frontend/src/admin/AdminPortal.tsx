import clsx from 'clsx'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { apiClient } from '../api/client'
import { payrollApi, type BackendPayrollRecord } from '../api/payroll'
import { Icon, type IconName } from '../MsuPayroll'
import type { MockUser } from '../auth/mockData'
import { Dashboard } from './Dashboard'
import {
  UserManagement,
  type DirectoryUser,
  type UserPreset,
} from './UserManagement'
import { MyAccount, profileFor } from '../account/MyAccount'
import { formatDateTime, type Activity, type AdminUser } from './data'
import { Toasts, type ToastItem } from './ui'
import {
  PortalAccountMenu,
  PortalPageHeader,
  ThemeToggle,
  useTheme,
} from '../portal/shared/PortalUi'
import {
  PortalSidebar,
  useSidebarState,
} from '../portal/shared/PortalSidebar'

export type Page = 'dashboard' | 'users' | 'account'

const nav: { page: Page; label: string; icon: IconName }[] = [
  { page: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
  { page: 'users', label: 'User Management', icon: 'users' },
]

export function AdminPortal({
  user,
  onSignOut,
  headerExtra,
}: {
  user: MockUser
  onSignOut: () => void
  headerExtra?: ReactNode
}) {
  const [dark, setDark] = useTheme()
  const [page, setPage] = useState<Page>('dashboard')
  const {
    collapsed,
    setCollapsed,
    mobileOpen,
    toggleSidebar,
    closeMobile,
  } = useSidebarState()
  const [users] = useState<AdminUser[]>([])
  const [directoryUsers, setDirectoryUsers] = useState<DirectoryUser[]>([])
  const [payrolls, setPayrolls] = useState<BackendPayrollRecord[]>([])
  const [activity, setActivity] = useState<Activity[]>([])
  const [preset, setPreset] = useState<UserPreset>({})
  const [toasts, setToasts] = useState<ToastItem[]>([])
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
    payrollApi
      .getAll()
      .then((rows) => {
        if (Array.isArray(rows)) setPayrolls(rows)
      })
      .catch((err) => console.warn('Failed to load payrolls for admin dashboard:', err))
  }, [fetchUsers])

  useEffect(() => {
    if (first.current) { first.current = false; return }
    document.getElementById('page-title')?.focus()
  }, [page])

  const go = (p: Page, next: UserPreset = {}) => {
    setPreset(next)
    setPage(p)
    closeMobile()
  }

  const record = useCallback((action: string, target: string, toast: string) => {
    setActivity((a) => [{ id: `s${Date.now()}`, actor: user.name, action, target, at: new Date().toISOString(), simulated: true }, ...a])
    setToasts((t) => [...t, { id: ++toastId.current, text: toast }])
  }, [user.name])

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), [])

  return (
    <div className={dark ? 'dark' : undefined}>
      <div className="min-h-dvh bg-canvas text-text flex">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:z-[70] focus:top-3 focus:left-3 focus:rounded-control focus:bg-accent focus:text-on-accent focus:px-4 focus:py-2 focus:text-sm focus:font-semibold">
          Skip to main content
        </a>

        <PortalSidebar
          portalTitle="System Administrator Portal"
          navLabel="System Administrator portal"
          sectionLabel="Administration"
          items={nav.map((n) => ({ id: n.page, label: n.label, icon: n.icon }))}
          activeId={page}
          onSelect={(id) => go(id as Page)}
          officeTitle="System Administrator"
          officeSubtitle={user.office}
          onSignOut={onSignOut}
          collapsed={collapsed}
          onToggleCollapse={() => setCollapsed((c) => !c)}
          mobileOpen={mobileOpen}
          onCloseMobile={closeMobile}
        />

        <div className="flex-1 min-w-0 flex flex-col">
          <header className="sticky top-0 z-20 bg-surface/95 backdrop-blur-md border-b border-border shadow-[0_1px_2px_rgb(15_35_66/0.04)] pt-[env(safe-area-inset-top)] print:hidden">
            <div className="h-16 px-3 sm:px-6 flex items-center gap-2.5">
              <button
                type="button"
                onClick={toggleSidebar}
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                aria-expanded={!collapsed}
                className="size-9.5 grid place-items-center rounded-control text-text-muted hover:text-text hover:bg-info-soft cursor-pointer transition-colors"
              >
                <Icon name="menu" size={19} />
              </button>
              <div className="flex-1 min-w-0 flex items-center gap-2">
                <span className="hidden md:inline-flex items-center rounded-md bg-info-soft border border-primary/15 px-2 py-0.5 text-[11px] font-bold tracking-tight text-primary shrink-0">
                  MSU–Naawan
                </span>
                <p className="min-w-0 text-sm sm:text-[15px] font-semibold truncate text-text">
                  System Administrator
                  <span className="hidden sm:inline text-text-muted font-normal">
                    {' '}/ {nav.find((n) => n.page === page)?.label ?? (page === 'account' ? 'My Account' : 'Dashboard')}
                  </span>
                </p>
              </div>
              {headerExtra}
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
            <div className={clsx('mx-auto w-full grid gap-6 transition-[max-width] duration-200', collapsed ? 'max-w-[96rem]' : 'max-w-6xl')}>
              {page === 'dashboard' && (
                <Dashboard
                  users={users}
                  directoryUsers={directoryUsers}
                  activity={activity}
                  payrolls={payrolls}
                  onGo={go}
                />
              )}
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
          <footer className="border-t border-border/70 bg-surface/60 px-4 sm:px-6 lg:px-8 py-3 text-[11px] text-text-muted flex flex-wrap items-center justify-between gap-2 print:hidden">
            <span>
              Mindanao State University at Naawan · Automated Payroll Management System
            </span>
            <span className="font-medium">
              System Administrator Portal · {user.office}
            </span>
          </footer>
        </div>
      </div>
      <Toasts items={toasts} onDismiss={dismiss} />
    </div>
  )
}
