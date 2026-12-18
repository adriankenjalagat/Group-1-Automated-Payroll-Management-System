/**
 * TEMPORARY DEVELOPMENT TOOL — Account Switcher Button Dropdown
 *
 * Rendered on the left side of the header Notification Bell button (and floating
 * top-right on the Sign-In screen). Uses real `POST /api/auth/login` calls so
 * every switch issues a genuine PostgreSQL JWT (`msu_token`) and remounts the
 * portal with fresh database data.
 *
 * TO REMOVE LATER:
 *   1. Delete this file: frontend/src/dev/DevUserSwitcher.tsx
 *   2. Remove the `// DEV-ONLY` lines in frontend/src/auth/AuthFlow.tsx
 *      (and optional `headerLeftOfBell` / `headerExtra` props if desired)
 */
import clsx from "clsx"
import { useCallback, useEffect, useRef, useState } from "react"
import { authApi } from "../api/auth"
import type { MockUser } from "../auth/mockData"
import { Icon } from "../MsuPayroll"

type DevAccount = {
  username: string
  name: string
  role: string
  office: string
}

const DEV_ACCOUNTS: readonly DevAccount[] = [
  {
    username: "msantos",
    name: "Maria Santos",
    role: "Employee",
    office: "Information Systems Office",
  },
  {
    username: "arivera",
    name: "Alex Rivera",
    role: "Immediate Supervisor",
    office: "College of Fisheries",
  },
  {
    username: "avillanueva",
    name: "Ana Villanueva",
    role: "HR Office",
    office: "Human Resource Office",
  },
  {
    username: "jdelacruz",
    name: "Jose Dela Cruz",
    role: "Accounting",
    office: "Accounting Office",
  },
  {
    username: "etorres",
    name: "Elena Torres",
    role: "Cost Center Signatory",
    office: "College of Fisheries",
  },
  {
    username: "mlim",
    name: "Marco Lim",
    role: "Budget Office",
    office: "Budget Office",
  },
  {
    username: "accountant.demo",
    name: "Fictional Accountant",
    role: "Accountant",
    office: "Accounting Office",
  },
  {
    username: "tnavarro",
    name: "Teresa Navarro",
    role: "Office of the Chancellor",
    office: "Office of the Chancellor",
  },
  {
    username: "caquino",
    name: "Carlo Aquino",
    role: "Cashier",
    office: "Cashier Office",
  },
  {
    username: "engkoy.junio",
    name: "Engkoy Junio",
    role: "Employee",
    office: "College of Fisheries",
  },
  {
    username: "rbautista",
    name: "Ramon Bautista",
    role: "System Administrator",
    office: "Information Systems Office",
  },
]

export function DevUserSwitcher({
  currentUser,
  onSwitchUser,
  onSignOut,
  floating = false,
}: {
  currentUser: MockUser | null
  onSwitchUser: (user: MockUser) => void
  onSignOut: () => void
  floating?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [loadingUsername, setLoadingUsername] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false)
    }
    document.addEventListener("mousedown", onPointerDown)
    document.addEventListener("keydown", onKeyDown)
    return () => {
      document.removeEventListener("mousedown", onPointerDown)
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [open])

  const switchTo = useCallback(
    async (username: string) => {
      if (!username || loadingUsername) return
      setLoadingUsername(username)
      setError(null)
      try {
        const res = await authApi.login(username, username)
        if (!res.token || !res.user) {
          throw new Error("Incomplete login response from server.")
        }
        sessionStorage.setItem("msu_token", res.token)
        sessionStorage.setItem("msu_user", JSON.stringify(res.user))
        onSwitchUser(res.user)
        setOpen(false)
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : `Failed to switch to ${username}.`,
        )
      } finally {
        setLoadingUsername(null)
      }
    },
    [loadingUsername, onSwitchUser],
  )

  if (!import.meta.env.DEV) return null

  const isBusy = Boolean(loadingUsername)

  return (
    <div
      ref={containerRef}
      className={clsx(
        "font-sans print:hidden",
        floating ? "fixed top-3 right-4 z-50" : "relative shrink-0",
      )}
    >
      <button
        type="button"
        disabled={isBusy}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Switch user account (Dev tool)"
        title="Switch user account (Dev tool)"
        onClick={() => setOpen((prev) => !prev)}
        className="flex h-10 items-center gap-2 rounded-control border border-border bg-surface px-2.5 text-xs font-semibold text-text shadow-xs transition-colors hover:bg-info-soft cursor-pointer disabled:opacity-60"
      >
        <span className="rounded bg-amber-400/90 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-slate-950">
          DEV
        </span>
        <span className="hidden sm:inline max-w-[140px] truncate">
          {loadingUsername
            ? `Switching...`
            : currentUser
              ? currentUser.roles[0]
              : "Switch User"}
        </span>
        <Icon
          name="chevronDown"
          size={15}
          className={clsx(
            "text-text-muted transition-transform",
            open && "rotate-180",
          )}
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Switch development account"
          className="elevate absolute right-0 mt-2 z-40 w-72 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-card border border-border bg-surface text-text"
        >
          <div className="flex items-center justify-between border-b border-border px-3 py-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              Switch Account (Dev)
            </span>
            {currentUser && (
              <span className="font-mono text-[10px] text-text-muted">
                {currentUser.username}
              </span>
            )}
          </div>

          {error && (
            <div className="border-b border-border bg-danger-soft px-3 py-2 text-xs text-danger">
              {error}
            </div>
          )}

          <ul className="max-h-80 overflow-y-auto p-1.5 grid gap-0.5">
            {DEV_ACCOUNTS.map((acct) => {
              const active = currentUser?.username === acct.username
              const loading = loadingUsername === acct.username
              return (
                <li key={acct.username}>
                  <button
                    type="button"
                    role="menuitem"
                    disabled={isBusy}
                    onClick={() => void switchTo(acct.username)}
                    className={clsx(
                      "flex w-full items-center justify-between gap-2 rounded-control px-2.5 py-2 text-left transition-colors cursor-pointer disabled:opacity-60",
                      active
                        ? "bg-info-soft text-primary font-semibold"
                        : "text-text hover:bg-info-soft",
                    )}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold">
                        {acct.name}
                        {active && (
                          <span className="ml-1.5 text-[10px] font-bold text-success">
                            ● Active
                          </span>
                        )}
                      </p>
                      <p className="truncate text-[11px] text-text-muted">
                        {acct.role}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-text-muted">
                      {loading ? "..." : acct.username}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>

          {currentUser && (
            <div className="border-t border-border p-1.5">
              <button
                type="button"
                role="menuitem"
                disabled={isBusy}
                onClick={() => {
                  setOpen(false)
                  onSignOut()
                }}
                className="flex w-full items-center justify-center gap-2 rounded-control px-2.5 py-1.5 text-xs font-medium text-text-muted hover:bg-info-soft hover:text-text cursor-pointer disabled:opacity-60"
              >
                <Icon name="logout" size={14} /> Sign Out
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
