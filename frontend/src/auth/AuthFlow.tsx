import { useEffect, useState } from "react"
import { authApi } from "../api/auth"
import { AuthShell } from "./AuthShell"
import {
  AdminAssistedRecovery,
  ForgotPassword,
  RecoveryConfirmation,
  SignIn,
} from "./SignInViews"
import {
  ActivateAccount,
  ActivationUnavailable,
  ResetUnavailable,
  SetNewPassword,
  Success,
} from "./AccountViews"
import { DashboardHandoff, WorkspaceSelector } from "./HandoffViews"
import type { MockUser, Role } from "./mockData"
import { AdminPortal } from "../admin/AdminPortal"
import { RolePortal } from "../portal/RolePortal"
import type { PortalRole } from "../portal/roles"
// DEV-ONLY: Delete this import and `<DevUserSwitcher />` below (plus frontend/src/dev/DevUserSwitcher.tsx) before production
import { DevUserSwitcher } from "../dev/DevUserSwitcher"

type View =
  | "signIn"
  | "forgot"
  | "recoverySent"
  | "adminRecovery"
  | "activate"
  | "activationUnavailable"
  | "activationInvalid"
  | "activationSuccess"
  | "setPassword"
  | "resetUnavailable"
  | "resetSuccess"
  | "workspace"
  | "dashboard"
  | "adminPortal"
  | "rolePortal"

function isTokenExpired(token: string | null): boolean {
  if (!token) return true
  const parts = token.split('.')
  if (parts.length !== 3) return true
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const payload = JSON.parse(atob(base64)) as { exp?: number }
    if (typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now()) {
      return true
    }
    return false
  } catch {
    return true
  }
}

function getInitialAuth(): { user: MockUser | null; view: View; role: Role } {
  try {
    const token = sessionStorage.getItem("msu_token")
    const raw = sessionStorage.getItem("msu_user")
    if (isTokenExpired(token)) {
      sessionStorage.removeItem("msu_token")
      sessionStorage.removeItem("msu_user")
      return { user: null, role: "Employee", view: "signIn" }
    }
    if (raw) {
      const parsed = JSON.parse(raw) as MockUser
      if (parsed && parsed.roles && parsed.roles.length > 0) {
        const primaryRole = parsed.roles[0]
        return {
          user: parsed,
          role: primaryRole,
          view: primaryRole === "System Administrator" ? "adminPortal" : "rolePortal",
        }
      }
    }
  } catch {
    // Ignore JSON parse errors
  }
  return { user: null, role: "Employee", view: "signIn" }
}

export function AuthFlow() {
  const [initial] = useState(getInitialAuth)
  const [view, setView] = useState<View>(initial.view)
  const [identifier, setIdentifier] = useState("")
  const [resetToken, setResetToken] = useState("")
  const [user, setUser] = useState<MockUser | null>(initial.user)
  const [role, setRole] = useState<Role>(initial.role)
  const [sessionNotice, setSessionNotice] = useState("")
  const [switchNonce, setSwitchNonce] = useState(0)

  useEffect(() => {
    document.getElementById("view-title")?.focus()
  }, [view])

  useEffect(() => {
    const handleAuthExpired = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail
      sessionStorage.removeItem("msu_token")
      sessionStorage.removeItem("msu_user")
      setSessionNotice(detail || "Your session is invalid or expired. Please sign in again.")
      setUser(null)
      setView("signIn")
    }
    window.addEventListener("msu-auth-expired", handleAuthExpired)
    return () => window.removeEventListener("msu-auth-expired", handleAuthExpired)
  }, [])

  useEffect(() => {
    const handleUserUpdated = (event: Event) => {
      const updated = (event as CustomEvent<MockUser>).detail
      if (updated) {
        setUser(updated)
      }
    }
    window.addEventListener("msu-user-updated", handleUserUpdated)
    return () => window.removeEventListener("msu-user-updated", handleUserUpdated)
  }, [])

  useEffect(() => {
    const token = sessionStorage.getItem("msu_token")
    if (!user || isTokenExpired(token)) return
    let active = true
    authApi
      .me()
      .then((res) => {
        if (!active || !res?.user) return
        setUser((prev) => {
          const merged = prev ? { ...prev, ...res.user } : res.user
          sessionStorage.setItem("msu_user", JSON.stringify(merged))
          if (merged.profilePhoto && merged.username) {
            localStorage.setItem(`msu_profile_photo_${merged.username}`, merged.profilePhoto)
          }
          return merged
        })
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [user?.username])

  const signOut = () => {
    sessionStorage.removeItem("msu_user")
    sessionStorage.removeItem("msu_token")
    localStorage.removeItem("msu_user")
    localStorage.removeItem("msu_token")
    setSessionNotice("")
    setUser(null)
    setView("signIn")
  }

  const toSignIn = () => setView("signIn")

  function signedIn(u: MockUser) {
    setSessionNotice("")
    setUser(u)
    setSwitchNonce((n) => n + 1)
    if (u.roles.length > 1) return setView("workspace")
    setRole(u.roles[0])
    setView(
      u.roles[0] === "System Administrator" ? "adminPortal" : "rolePortal",
    )
  }

  // DEV-ONLY: Remove before production
  const devSwitcher = import.meta.env.DEV ? (
    <DevUserSwitcher
      currentUser={user}
      onSwitchUser={signedIn}
      onSignOut={signOut}
    />
  ) : null

  if (view === "adminPortal" && user) {
    return (
      <AdminPortal
        key={`${user.username}-${switchNonce}`}
        user={user}
        onSignOut={signOut}
        headerExtra={devSwitcher}
      />
    )
  }

  if (view === "rolePortal" && user) {
    const start = (
      role === "System Administrator" ? "Employee" : role
    ) as PortalRole
    return (
      <RolePortal
        key={`${user.username}-${switchNonce}`}
        user={user}
        initialRole={start}
        onSignOut={signOut}
        headerLeftOfBell={devSwitcher}
      />
    )
  }

  return (
    <>
      {import.meta.env.DEV && (
        <DevUserSwitcher
          floating
          currentUser={user}
          onSwitchUser={signedIn}
          onSignOut={signOut}
        />
      )}
      <AuthShell>
      <div key={view}>
        {view === "signIn" && (
          <SignIn onForgot={() => setView("forgot")} onSuccess={signedIn} sessionMessage={sessionNotice} />
        )}
        {view === "forgot" && (
          <ForgotPassword
            onBack={toSignIn}
            onSent={(id, token) => {
              setIdentifier(id)
              if (token) setResetToken(token)
              setView("recoverySent")
            }}
          />
        )}
        {view === "recoverySent" && (
          <RecoveryConfirmation
            identifier={identifier}
            onBack={toSignIn}
            onAdmin={() => setView("adminRecovery")}
            onOpenLink={() => setView("setPassword")}
          />
        )}
        {view === "adminRecovery" && (
          <AdminAssistedRecovery onBack={toSignIn} />
        )}
        {view === "activate" && (
          <ActivateAccount
            onDone={() => setView("setPassword")}
          />
        )}
        {view === "activationUnavailable" && (
          <ActivationUnavailable
            kind="expired"
            onBack={toSignIn}
            onAdmin={() => setView("adminRecovery")}
          />
        )}
        {view === "activationInvalid" && (
          <ActivationUnavailable
            kind="invalid"
            onBack={toSignIn}
            onAdmin={() => setView("adminRecovery")}
          />
        )}
        {view === "activationSuccess" && (
          <Success
            title="Account activated"
            text="Your university account has been created and verified. Sign in to access your payroll portal."
            cta="Continue to sign in"
            onNext={toSignIn}
          />
        )}
        {view === "setPassword" && (
          <SetNewPassword
            token={resetToken}
            onDone={() => setView("resetSuccess")}
          />
        )}
        {view === "resetUnavailable" && (
          <ResetUnavailable
            onRequest={() => setView("forgot")}
            onAdmin={() => setView("adminRecovery")}
          />
        )}
        {view === "resetSuccess" && (
          <Success
            title="Password updated"
            text="Your password was changed. Sign in with your new password."
            cta="Back to sign in"
            onNext={toSignIn}
          />
        )}
        {view === "workspace" && user && (
          <WorkspaceSelector
            user={user}
            onSignOut={signOut}
            onPick={(r) => {
              setRole(r)
              setView(
                r === "System Administrator" ? "adminPortal" : "rolePortal",
              )
            }}
          />
        )}
        {view === "dashboard" && user && (
          <DashboardHandoff
            user={user}
            role={role}
            onSignOut={signOut}
            onSwitch={
              user.roles.length > 1 ? () => setView("workspace") : undefined
            }
          />
        )}
      </div>
    </AuthShell>
    </>
  )
}
