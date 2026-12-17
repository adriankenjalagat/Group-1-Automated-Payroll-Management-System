import clsx from 'clsx'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { apiClient } from '../api/client'
import { payrollApi, type BackendPayrollRecord } from '../api/payroll'
import logo from '../assets/logo.png'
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
  const [drawer, setDrawer] = useState(() => window.innerWidth >= 1024)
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

  return (
    <div className={dark ? 'dark' : undefined}>
      <div className="min-h-dvh bg-canvas text-text flex">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:z-[70] focus:top-3 focus:left-3 focus:rounded-control focus:bg-accent focus:text-on-accent focus:px-4 focus:py-2 focus:text-sm focus:font-semibold">
          Skip to main content
        </a>

        {drawer && (
          <div className="fixed inset-0 z-40 lg:static lg:inset-auto lg:z-auto lg:shrink-0">
            <div className="absolute inset-0 bg-deep/30 lg:hidden" onClick={() => setDrawer(false)} aria-hidden="true" />
            <aside aria-label="Menu" className="on-dark absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-[#0f2342] text-white flex flex-col pt-[env(safe-area-inset-top)] border-r border-white/10 shadow-xl overflow-x-hidden lg:sticky lg:top-0 lg:h-dvh lg:w-[17rem] lg:max-w-none print:hidden">
              <div className="h-[3px] w-full msu-gold-stripe shrink-0" aria-hidden="true" />
              <div className="flex items-center gap-3 px-4 py-4 shrink-0 border-b border-white/10">
                <span className="rounded-full bg-white/10 p-1 ring-2 ring-[#e5b74a]/45 shrink-0 shadow-sm">
                  <img src={logo} alt="Mindanao State University at Naawan seal" className="size-9 shrink-0" />
                </span>
                <div className="min-w-0 leading-tight">
                  <p className="font-bold text-[15px] tracking-tight text-white">MSU–Naawan</p>
                  <p className="text-[11px] font-medium text-[#e5b74a] truncate mt-0.5">System Administrator Portal</p>
                </div>
              </div>
              <div className="px-3 py-4 overflow-y-auto flex-1">
                <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                  Administration
                </p>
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
                          'flex items-center gap-3 min-h-10.5 py-2 px-3 rounded-control text-[13.5px] cursor-pointer transition-all border-l-[3px]',
                          active
                            ? 'bg-white/12 text-white font-semibold border-[#e5b74a] shadow-[inset_0_1px_0_rgb(255_255_255/0.08)]'
                            : 'border-transparent text-slate-300 hover:bg-white/[0.07] hover:text-white font-medium',
                        )}
                      >
                        <Icon name={n.icon} size={18} className={clsx('shrink-0', active ? 'text-[#e5b74a]' : 'text-slate-400')} />
                        <span className="flex-1 text-left truncate">{n.label}</span>
                      </button>
                    )
                  })}
                </nav>
              </div>
              <div className="mt-auto p-3 border-t border-white/10 grid gap-2.5 bg-[#0b1b34]/70">
                <div className="rounded-control bg-white/[0.06] border border-white/10 px-3.5 py-3">
                  <p className="text-[10px] uppercase tracking-[0.11em] font-bold text-[#e5b74a]">Authorized Office</p>
                  <p className="mt-1 text-xs font-semibold text-white truncate">System Administrator</p>
                  <p className="text-[11px] text-slate-300/80 truncate mt-0.5">{user.office}</p>
                </div>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="flex items-center gap-2.5 h-10 w-full rounded-control border border-white/10 bg-white/[0.04] px-3 text-xs font-semibold text-slate-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                >
                  <Icon name="logout" size={16} className="shrink-0 text-slate-400" />
                  <span className="flex-1 text-left">Sign Out</span>
                </button>
              </div>
            </aside>
          </div>
        )}

        <div className="flex-1 min-w-0 flex flex-col">
          <header className="sticky top-0 z-20 bg-surface/95 backdrop-blur-md border-b border-border shadow-[0_1px_2px_rgb(15_35_66/0.04)] pt-[env(safe-area-inset-top)] print:hidden">
            <div className="h-16 px-3 sm:px-6 flex items-center gap-2.5">
              <button type="button" onClick={() => setDrawer((d) => !d)} aria-label={drawer ? 'Hide menu' : 'Show menu'} aria-expanded={drawer} className="size-9.5 grid place-items-center rounded-control text-text-muted hover:text-text hover:bg-info-soft cursor-pointer transition-colors">
                <Icon name="menu" size={19} />
              </button>
              <div className="flex-1 min-w-0 flex items-center gap-2">
                <span className="hidden md:inline-flex items-center rounded-md bg-info-soft border border-primary/15 px-2 py-0.5 text-[11px] font-bold tracking-tight text-primary shrink-0">
                  MSU–Naawan
                </span>
                <p className="min-w-0 text-sm sm:text-[15px] font-semibold truncate text-text">
                  System Administrator
                  <span className="hidden sm:inline text-text-muted font-normal">
                    {' '}/ {nav.find((n) => n.page === page)?.label ?? 'Dashboard'}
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
            <div className={clsx('mx-auto w-full grid gap-6 transition-[max-width] duration-200', drawer ? 'max-w-6xl' : 'max-w-[96rem]')}>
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
