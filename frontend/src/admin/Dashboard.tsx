import { Button, Icon } from '../MsuPayroll'
import type { Page } from './AdminPortal'
import type { Activity, AdminUser } from './data'
import type { DirectoryUser, UserPreset } from './UserManagement'
import { PortalPageHeader } from '../portal/shared/PortalUi'
import type { BackendPayrollRecord } from '../api/payroll'
import {
  PayrollTimelineTracker,
  buildBackendPayrollTimeline,
  type TrackablePayrollItem,
} from '../portal/shared/PayrollTimeline'

function StatusBadge({ status }: { status: 'Active' | 'Deactivated' }) {
  return (
    <span
      className={
        status === 'Active'
          ? 'inline-flex items-center gap-1.5 rounded-full bg-success-soft px-2.5 py-1 text-xs font-semibold text-success'
          : 'inline-flex items-center gap-1.5 rounded-full bg-danger-soft px-2.5 py-1 text-xs font-semibold text-danger'
      }
    >
      <span
        className={
          status === 'Active'
            ? 'size-1.5 rounded-full bg-success'
            : 'size-1.5 rounded-full bg-danger'
        }
        aria-hidden="true"
      />
      {status}
    </span>
  )
}

export function Dashboard({
  directoryUsers = [],
  payrolls = [],
  onGo,
}: {
  users: AdminUser[]
  directoryUsers?: DirectoryUser[]
  activity: Activity[]
  payrolls?: BackendPayrollRecord[]
  onGo: (page: Page, preset?: UserPreset) => void
}) {
  const timelineItems: TrackablePayrollItem[] = [...payrolls]
    .sort((a, b) =>
      (b.updatedAt ?? b.createdAt ?? '').localeCompare(
        a.updatedAt ?? a.createdAt ?? '',
      ),
    )
    .map((p) => {
      const data = buildBackendPayrollTimeline(p)
      return {
        id: `PAY-DB-${p.id}`,
        label: `PAY-DB-${p.id} · ${data.payrollType ?? p.department} · ${p.period}${data.fund ? ` (${data.fund})` : ''}`,
        data,
      }
    })

  const previewUsers = directoryUsers.slice(0, 6)

  return (
    <div className="grid gap-6 font-sans">
      <PortalPageHeader
        eyebrow="MSU–Naawan · System Administration"
        title="Administrator Dashboard"
        subtitle="Manage user accounts, assign employee payroll types, and monitor active payroll batches."
        action={
          <Button type="button" onClick={() => onGo('users')}>
            <Icon name="plus" size={16} />
            Open User Management
          </Button>
        }
      />

      <PayrollTimelineTracker
        items={timelineItems}
        highlightRole="System Administrator"
        selectorLabel="Linked Payroll:"
        emptyTitle="No payroll batches created yet"
        emptyDescription="Each timeline tracks a specific payroll batch across all 12 workflow stages."
      />

      <section
        className="msu-kpi-card overflow-hidden rounded-card bg-surface"
        aria-labelledby="users-preview-title"
      >
        <div className="flex items-start justify-between gap-4 border-b border-border p-5">
          <div className="flex min-w-0 items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-control bg-accent text-on-accent">
              <Icon name="users" size={20} />
            </span>
            <div>
              <p
                id="users-preview-title"
                role="heading"
                aria-level={2}
                className="text-base font-semibold leading-snug"
              >
                User Management
              </p>
              <p className="mt-1 text-xs leading-relaxed text-text-muted">
                Add employee accounts and assign their Payroll Type checklist ({directoryUsers.length} total accounts).
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="link"
            onClick={() => onGo('users')}
            className="shrink-0 whitespace-nowrap"
          >
            Manage Users <Icon name="arrowRight" size={15} />
          </Button>
        </div>

        {previewUsers.length > 0 ? (
          <ul className="divide-y divide-border">
            {previewUsers.map((u) => (
              <li key={u.userId} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold leading-snug">{u.name}</p>
                    <p className="mt-1 text-xs text-text-muted">
                      {u.role} · @{u.username}
                    </p>
                  </div>
                  <StatusBadge status={u.status} />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="px-5 py-10 text-center">
            <Icon name="users" size={24} className="mx-auto text-text-muted" />
            <p className="mt-3 text-sm font-medium">No user accounts loaded yet</p>
          </div>
        )}
      </section>
    </div>
  )
}
