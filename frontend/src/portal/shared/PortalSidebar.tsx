import clsx from 'clsx'
import { useCallback, useEffect, useState } from 'react'
import logo from '../../assets/logo.png'
import { Icon, type IconName } from '../../MsuPayroll'

export type SidebarNavItem = {
  id: string
  label: string
  icon: IconName
}

export function useSidebarState(storageKey = 'msu_sidebar_collapsed') {
  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window === 'undefined') return false
    try {
      return localStorage.getItem(storageKey) === 'true'
    } catch {
      return false
    }
  })
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, String(collapsed))
    } catch {
      // ignore storage errors
    }
  }, [collapsed, storageKey])

  useEffect(() => {
    if (!mobileOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [mobileOpen])

  const toggleSidebar = useCallback(() => {
    if (typeof window !== 'undefined' && window.innerWidth >= 768) {
      setCollapsed((c) => !c)
    } else {
      setMobileOpen((o) => !o)
    }
  }, [])

  const closeMobile = useCallback(() => {
    setMobileOpen(false)
  }, [])

  return {
    collapsed,
    setCollapsed,
    mobileOpen,
    setMobileOpen,
    toggleSidebar,
    closeMobile,
  }
}

type PortalSidebarProps = {
  portalTitle: string
  navLabel: string
  sectionLabel: string
  items: SidebarNavItem[]
  activeId: string
  onSelect: (id: string) => void
  officeTitle: string
  officeSubtitle: string
  onSignOut: () => void
  collapsed: boolean
  onToggleCollapse?: () => void
  mobileOpen: boolean
  onCloseMobile: () => void
}

function SidebarContent({
  portalTitle,
  navLabel,
  sectionLabel,
  items,
  activeId,
  onSelect,
  officeTitle,
  officeSubtitle,
  onSignOut,
  isCollapsed,
  onToggleCollapse,
  showMobileClose,
  onCloseMobile,
}: Omit<PortalSidebarProps, 'collapsed' | 'mobileOpen'> & {
  isCollapsed: boolean
  showMobileClose?: boolean
}) {
  return (
    <>
      <div className="h-[3px] w-full msu-gold-stripe shrink-0" aria-hidden="true" />

      <div
        className={clsx(
          'flex items-center shrink-0 border-b border-white/10 min-h-[4.5rem]',
          isCollapsed ? 'justify-center px-2 py-3.5' : 'gap-3 px-4 py-3.5',
        )}
      >
        {isCollapsed ? (
          <button
            type="button"
            onClick={onToggleCollapse}
            title={`MSU–Naawan · ${portalTitle} (Click to expand)`}
            aria-label={`Expand sidebar — MSU–Naawan ${portalTitle}`}
            className="group relative rounded-full bg-white/10 p-1 ring-2 ring-[#e5b74a]/45 shrink-0 shadow-sm hover:ring-[#e5b74a] transition-all cursor-pointer"
          >
            <img
              src={logo}
              alt="Mindanao State University at Naawan seal"
              className="size-9 shrink-0"
            />
            <span
              role="tooltip"
              className="pointer-events-none invisible opacity-0 group-hover:visible group-hover:opacity-100 group-focus-visible:visible group-focus-visible:opacity-100 transition-all duration-150 absolute left-full top-1/2 -translate-y-1/2 ml-3 z-50 whitespace-nowrap rounded-control bg-[#0b182e] border border-white/15 px-3 py-1.5 text-left shadow-lg"
            >
              <span className="block text-xs font-bold text-white">MSU–Naawan</span>
              <span className="block text-[11px] font-medium text-[#e5b74a]">
                {portalTitle}
              </span>
            </span>
          </button>
        ) : (
          <>
            <span className="rounded-full bg-white/10 p-1 ring-2 ring-[#e5b74a]/45 shrink-0 shadow-sm">
              <img
                src={logo}
                alt="Mindanao State University at Naawan seal"
                className="size-9 shrink-0"
              />
            </span>
            <div className="min-w-0 flex-1 leading-tight">
              <p className="font-bold text-[15px] tracking-tight text-white truncate">
                MSU–Naawan
              </p>
              <p className="text-[11px] font-medium text-[#e5b74a] truncate mt-0.5">
                {portalTitle}
              </p>
            </div>
            {showMobileClose && (
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="size-8 grid place-items-center rounded-control text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer transition-colors shrink-0"
              >
                <Icon name="x" size={17} />
              </button>
            )}
          </>
        )}
      </div>

      <div
        className={clsx(
          'py-4 flex-1',
          isCollapsed ? 'px-2 overflow-visible' : 'px-3 overflow-y-auto',
        )}
      >
        {isCollapsed ? (
          <div className="mx-auto mb-3 h-px w-7 bg-white/15" aria-hidden="true" />
        ) : (
          <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400 truncate">
            {sectionLabel}
          </p>
        )}

        <nav aria-label={navLabel} className="grid gap-1.5">
          {items.map((item) => {
            const active = item.id === activeId
            if (isCollapsed) {
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelect(item.id)}
                  aria-current={active ? 'page' : undefined}
                  aria-label={item.label}
                  title={item.label}
                  className={clsx(
                    'group relative mx-auto flex size-11 items-center justify-center rounded-control cursor-pointer transition-all',
                    active
                      ? 'bg-white/14 text-[#e5b74a] ring-1 ring-[#e5b74a]/45 shadow-[inset_0_1px_0_rgb(255_255_255/0.1)]'
                      : 'text-slate-300 hover:bg-white/[0.09] hover:text-white',
                  )}
                >
                  {active && (
                    <span
                      className="absolute -left-2 top-1/2 -translate-y-1/2 h-6 w-1 rounded-r-full bg-[#e5b74a]"
                      aria-hidden="true"
                    />
                  )}
                  <Icon
                    name={item.icon}
                    size={19}
                    className={clsx(
                      'shrink-0',
                      active ? 'text-[#e5b74a]' : 'text-slate-300 group-hover:text-white',
                    )}
                  />
                  <span
                    role="tooltip"
                    className="pointer-events-none invisible opacity-0 group-hover:visible group-hover:opacity-100 group-focus-visible:visible group-focus-visible:opacity-100 transition-all duration-150 absolute left-full top-1/2 -translate-y-1/2 ml-3 z-50 whitespace-nowrap rounded-control bg-[#0b182e] border border-white/15 px-3 py-1.5 text-xs font-semibold text-white shadow-lg"
                  >
                    {item.label}
                  </span>
                </button>
              )
            }

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                aria-current={active ? 'page' : undefined}
                className={clsx(
                  'flex items-center gap-3 min-h-10.5 py-2 px-3 rounded-control text-[13.5px] cursor-pointer transition-all border-l-[3px]',
                  active
                    ? 'bg-white/12 text-white font-semibold border-[#e5b74a] shadow-[inset_0_1px_0_rgb(255_255_255/0.08)]'
                    : 'border-transparent text-slate-300 hover:bg-white/[0.07] hover:text-white font-medium',
                )}
              >
                <Icon
                  name={item.icon}
                  size={18}
                  className={clsx(
                    'shrink-0',
                    active ? 'text-[#e5b74a]' : 'text-slate-400',
                  )}
                />
                <span className="flex-1 text-left truncate">{item.label}</span>
              </button>
            )
          })}
        </nav>
      </div>

      <div
        className={clsx(
          'mt-auto border-t border-white/10 grid gap-2.5 bg-[#0b1b34]/70',
          isCollapsed ? 'p-2.5' : 'p-3',
        )}
      >
        {isCollapsed ? (
          <>
            <div
              tabIndex={0}
              title={`Authorized Office: ${officeTitle} · ${officeSubtitle}`}
              aria-label={`Authorized Office: ${officeTitle}, ${officeSubtitle}`}
              className="group relative mx-auto size-10 grid place-items-center rounded-control bg-white/[0.06] border border-white/10 text-[#e5b74a]"
            >
              <Icon name="building" size={17} />
              <span
                role="tooltip"
                className="pointer-events-none invisible opacity-0 group-hover:visible group-hover:opacity-100 group-focus-visible:visible group-focus-visible:opacity-100 transition-all duration-150 absolute left-full top-1/2 -translate-y-1/2 ml-3 z-50 whitespace-nowrap rounded-control bg-[#0b182e] border border-white/15 px-3 py-2 text-left shadow-lg"
              >
                <span className="block text-[10px] font-bold uppercase tracking-[0.11em] text-[#e5b74a]">
                  Authorized Office
                </span>
                <span className="block text-xs font-semibold text-white mt-0.5">
                  {officeTitle}
                </span>
                <span className="block text-[11px] text-slate-300/85">
                  {officeSubtitle}
                </span>
              </span>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              aria-label="Sign Out"
              title="Sign Out"
              className="group relative mx-auto size-10 grid place-items-center rounded-control border border-white/10 bg-white/[0.04] text-slate-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            >
              <Icon name="logout" size={17} className="shrink-0 text-slate-300 group-hover:text-white" />
              <span
                role="tooltip"
                className="pointer-events-none invisible opacity-0 group-hover:visible group-hover:opacity-100 group-focus-visible:visible group-focus-visible:opacity-100 transition-all duration-150 absolute left-full top-1/2 -translate-y-1/2 ml-3 z-50 whitespace-nowrap rounded-control bg-[#0b182e] border border-white/15 px-3 py-1.5 text-xs font-semibold text-white shadow-lg"
              >
                Sign Out
              </span>
            </button>
          </>
        ) : (
          <>
            <div className="rounded-control bg-white/[0.06] border border-white/10 px-3.5 py-3">
              <p className="text-[10px] uppercase tracking-[0.11em] font-bold text-[#e5b74a]">
                Authorized Office
              </p>
              <p className="mt-1 text-xs font-semibold text-white truncate">
                {officeTitle}
              </p>
              <p className="text-[11px] text-slate-300/80 truncate mt-0.5">
                {officeSubtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="flex items-center gap-2.5 h-10 w-full rounded-control border border-white/10 bg-white/[0.04] px-3 text-xs font-semibold text-slate-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            >
              <Icon name="logout" size={16} className="shrink-0 text-slate-400" />
              <span className="flex-1 text-left">Sign Out</span>
            </button>
          </>
        )}
      </div>
    </>
  )
}

export function PortalSidebar(props: PortalSidebarProps) {
  const { collapsed, mobileOpen, onCloseMobile, onToggleCollapse, ...rest } = props

  return (
    <>
      {/* Desktop & tablet collapsible sidebar — smoothly collapses between full width and compact icon rail */}
      <aside
        aria-label="Menu"
        className={clsx(
          'on-dark hidden md:flex flex-col shrink-0 sticky top-0 h-dvh z-30 bg-[#0f2342] text-white border-r border-white/10 shadow-xl transition-[width] duration-200 ease-out print:hidden',
          collapsed
            ? 'w-[4.75rem] overflow-visible'
            : 'w-[16rem] lg:w-[17rem] overflow-x-hidden',
        )}
      >
        <SidebarContent
          {...rest}
          isCollapsed={collapsed}
          onToggleCollapse={onToggleCollapse}
          onCloseMobile={onCloseMobile}
        />
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden print:hidden">
          <div
            className="absolute inset-0 bg-deep/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside
            aria-label="Menu"
            className="on-dark absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-[#0f2342] text-white flex flex-col pt-[env(safe-area-inset-top)] border-r border-white/10 shadow-2xl overflow-x-hidden"
          >
            <SidebarContent
              {...rest}
              isCollapsed={false}
              showMobileClose
              onCloseMobile={onCloseMobile}
            />
          </aside>
        </div>
      )}
    </>
  )
}
