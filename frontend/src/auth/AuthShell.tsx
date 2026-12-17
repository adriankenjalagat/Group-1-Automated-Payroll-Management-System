import type { ReactNode } from 'react'
import { Icon } from '../MsuPayroll'
import logo from '../assets/logo.png'

function Brand({ dark }: { dark?: boolean }) {
  return (
    <div className="flex items-center gap-3.5">
      <span className="rounded-full bg-white/10 p-1 ring-2 ring-[#e5b74a]/50 shadow-md shrink-0">
        <img
          src={logo}
          alt="Mindanao State University at Naawan seal"
          className="size-11 sm:size-12 shrink-0"
        />
      </span>
      <div>
        <p className={`font-bold text-base sm:text-lg leading-tight tracking-tight ${dark ? 'text-white' : 'text-slate-900'}`}>
          Mindanao State University at Naawan
        </p>
        <p className={`text-xs sm:text-[13px] font-medium leading-tight mt-0.5 ${dark ? 'text-[#e5b74a]' : 'text-slate-500'}`}>
          Automated Payroll Management System
        </p>
      </div>
    </div>
  )
}

const points = [
  'Submit and verify DTR, FSR, and supporting payroll documents',
  'Track 12-stage institutional approvals from HR to Cashier release',
  'Role-based access across offices with official payslip publishing',
]

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-gradient-to-br from-[#0b182e] via-[#13294b] to-[#1b3a6b] flex flex-col justify-between">
      {/* MSU Academic Gold top institutional stripe */}
      <div className="h-1 w-full msu-gold-stripe shrink-0" aria-hidden="true" />

      {/* Subtle architectural radial glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 -left-32 size-[34rem] rounded-full bg-[#e5b74a]/[0.06] blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-40 -right-24 size-[36rem] rounded-full bg-blue-400/[0.08] blur-3xl"
      />

      <div className="relative z-10 flex flex-1 flex-col justify-between px-6 sm:px-12 lg:px-16 xl:px-20 py-7 lg:py-9">
        {/* Top Header */}
        <header className="w-full flex items-center justify-between gap-4">
          <Brand dark />
        </header>

        {/* Two-column executive split layout */}
        <main className="w-full max-w-6xl mx-auto my-auto py-8 lg:py-4 grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-center">
          {/* Left Institutional Column */}
          <div className="hidden lg:flex flex-col items-start max-w-lg">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#e5b74a]/35 bg-[#e5b74a]/10 px-3 py-1 text-[11px] font-bold tracking-[0.1em] uppercase text-[#f3ce74] mb-5">
              <span className="size-1.5 rounded-full bg-[#e5b74a]" />
              Official University Payroll Portal
            </span>
            <h1 className="text-4xl xl:text-[2.65rem] font-bold leading-[1.15] tracking-tight text-white mb-5">
              Streamlined, transparent<br />
              university payroll<br />
              operations.
            </h1>
            <p className="text-sm leading-relaxed text-slate-300/85 mb-8 max-w-md">
              Unified electronic workflow connecting Employees, Supervisors, HR, Accounting, Cost Centers, Budget, Chancellor, and Cashier offices.
            </p>
            <div className="w-full max-w-[440px] rounded-2xl bg-white/[0.05] border border-white/12 backdrop-blur-md p-6 shadow-xl">
              <ul className="flex flex-col gap-3.5">
                {points.map((p) => (
                  <li key={p} className="flex items-start gap-3 text-slate-100/95 text-sm">
                    <span className="mt-0.5 size-5 rounded-full bg-[#e5b74a] text-[#0b182e] flex items-center justify-center shrink-0 font-bold shadow-xs">
                      <Icon name="check" size={12} strokeWidth={3} />
                    </span>
                    <span className="leading-snug">{p}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Right Sign-In Card */}
          <div className="w-full flex flex-col items-center lg:items-end">
            <div className="w-full max-w-[430px]">
              <div className="overflow-hidden rounded-2xl bg-white border border-white/20 shadow-[0_24px_60px_-15px_rgb(5_12_26/0.55)]">
                <div className="h-1 w-full msu-gold-stripe" aria-hidden="true" />
                <div className="p-7 sm:p-9">
                  {children}
                </div>
              </div>
              <p className="text-center text-xs text-slate-300/70 mt-4 px-2">
                Authorized MSU–Naawan personnel only. Contact your System Administrator for account access.
              </p>
            </div>
          </div>
        </main>

        {/* Bottom Institutional Footer */}
        <footer className="w-full pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300/60">
          <span>Mindanao State University at Naawan · Naawan, Misamis Oriental</span>
          <span>Automated Payroll Management System</span>
        </footer>
      </div>
    </div>
  )
}

export function ViewHeader({ title, subtitle, icon }: { title: string; subtitle?: ReactNode; icon?: ReactNode }) {
  return (
    <header className="mb-6">
      {icon && <div className="mb-4">{icon}</div>}
      <h1 id="view-title" tabIndex={-1} className="text-2xl font-bold text-slate-900 tracking-tight outline-none">
        {title}
      </h1>
      {subtitle && <div className="mt-1.5 text-sm text-slate-600 leading-relaxed">{subtitle}</div>}
    </header>
  )
}

export function BackLink({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#17325c] hover:underline underline-offset-4 cursor-pointer rounded">
      <Icon name="arrowLeft" size={16} /> {children}
    </button>
  )
}
