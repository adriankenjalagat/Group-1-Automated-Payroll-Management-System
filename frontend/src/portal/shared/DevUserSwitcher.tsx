import { users, type MockUser, type Role } from "../../auth/mockData"

// Ordered to follow the 12-stage payroll lifecycle for quick end-to-end testing.
// DEV ONLY — delete this file and remove <DevUserSwitcher /> when ready for production.
const DEV_ROLE_ORDER: { role: Role; preferredUsername: string }[] = [
  { role: "Employee", preferredUsername: "msantos" },
  { role: "Immediate Supervisor", preferredUsername: "arivera" },
  { role: "HR Office", preferredUsername: "avillanueva" },
  { role: "Accounting", preferredUsername: "jdelacruz" },
  { role: "Cost Center Signatory", preferredUsername: "etorres" },
  { role: "Budget Office", preferredUsername: "mlim" },
  { role: "Accountant", preferredUsername: "accountant.demo" },
  { role: "Office of the Chancellor", preferredUsername: "tnavarro" },
  { role: "Cashier", preferredUsername: "caquino" },
  { role: "System Administrator", preferredUsername: "rbautista" },
]

const devAccounts: { role: Role; user: MockUser }[] = DEV_ROLE_ORDER.flatMap(
  ({ role, preferredUsername }) => {
    const match =
      users.find(
        (u) => u.username === preferredUsername && u.roles.includes(role),
      ) ?? users.find((u) => u.status === "active" && u.roles.includes(role))
    return match ? [{ role, user: match }] : []
  },
)

export function DevUserSwitcher({
  currentUsername,
  currentRole,
  onSwitch,
}: {
  currentUsername: string
  currentRole: Role
  onSwitch: (user: MockUser, role: Role) => void
}) {
  const currentValue = `${currentRole}::${currentUsername}`

  return (
    <div className="border-t border-dashed border-border-strong bg-canvas/60 px-4 py-3">
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <label
          htmlFor="dev-user-switcher"
          className="text-[0.6875rem] uppercase tracking-wider font-semibold text-warning"
        >
          Dev Only · Switch User
        </label>
        <span className="rounded-full bg-warning-soft text-warning px-1.5 py-0.5 text-[0.625rem] font-semibold">
          DEV
        </span>
      </div>
      <select
        id="dev-user-switcher"
        value={
          devAccounts.some(
            (a) => `${a.role}::${a.user.username}` === currentValue,
          )
            ? currentValue
            : `${currentRole}::${
                devAccounts.find((a) => a.role === currentRole)?.user
                  .username ?? currentUsername
              }`
        }
        onChange={(e) => {
          const [role, username] = e.target.value.split("::") as [Role, string]
          const found = devAccounts.find(
            (a) => a.role === role && a.user.username === username,
          )
          if (found) onSwitch(found.user, found.role)
        }}
        className="w-full h-9 rounded-control bg-surface border border-border-strong px-2.5 text-xs font-medium text-text cursor-pointer focus:border-primary"
      >
        {devAccounts.map(({ role, user }) => (
          <option
            key={`${role}::${user.username}`}
            value={`${role}::${user.username}`}
          >
            {role} — {user.name}
          </option>
        ))}
      </select>
    </div>
  )
}
