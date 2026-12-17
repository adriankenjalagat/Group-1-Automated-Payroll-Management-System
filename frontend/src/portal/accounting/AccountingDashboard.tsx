import clsx from "clsx"
import { Button, Icon, type IconName } from "../../MsuPayroll"
import type { DvRecord } from "./dvData"
import type { BudgetDocument } from "../budget/budgetData"
import type { HistoricalImportBatch } from "./historicalData"
import type { PayrollDraft } from "./payrollData"
import {
  PayrollTimelineTracker,
  buildPayrollTimeline,
  type TrackablePayrollItem,
} from "../shared/PayrollTimeline"

type ApprovalView = "progress" | "return"
type DvView = "review" | "progress" | "return"
type ReportShortcut = "register" | "deductions" | "employee" | "processing"
type ImportShortcut = "import" | "history" | "records"

type DashboardProps = {
  user: string
  drafts: PayrollDraft[]
  budgetDocuments?: BudgetDocument[]
  dvRecords: DvRecord[]
  historicalBatches?: HistoricalImportBatch[]
  onCreateDraft: () => void
  onPayroll: (draftId?: string) => void
  onComputation?: (draftId?: string) => void
  onApproval?: (draftId?: string, view?: ApprovalView) => void
  onDv: (dvId?: string, view?: DvView) => void
  onReport?: (report?: ReportShortcut) => void
  onImport?: (tab?: ImportShortcut, batchId?: string) => void
}

const peso = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 2,
})

const currentDate = new Intl.DateTimeFormat("en-PH", {
  weekday: "long",
  year: "numeric",
  month: "long",
  day: "numeric",
})

function SectionHeader({
  title,
  description,
  action,
  onAction,
}: {
  title: string
  description: string
  action?: string
  onAction?: () => void
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <p role="heading" aria-level={2} className="text-lg font-semibold">
          {title}
        </p>
        <p className="mt-1 text-sm text-text-muted">{description}</p>
      </div>
      {action && onAction && (
        <Button
          type="button"
          variant="secondary"
          className="shrink-0"
          onClick={onAction}
        >
          {action}
        </Button>
      )}
    </div>
  )
}

function OverviewCard({
  icon,
  title,
  count,
  description,
  action,
  onAction,
  emphasized,
}: {
  icon: IconName
  title: string
  count: number
  description: string
  action: string
  onAction: () => void
  emphasized?: boolean
}) {
  return (
    <section
      className={clsx(
        "msu-kpi-card flex flex-col rounded-card bg-surface p-5",
        emphasized && "border-warning/60",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="grid size-10 place-items-center rounded-control bg-info-soft text-primary">
          <Icon name={icon} size={19} />
        </span>
        <p className="text-3xl font-bold tabular-nums text-text">{count}</p>
      </div>
      <p className="mt-4 text-sm font-semibold">{title}</p>
      <p className="mt-1 text-xs leading-relaxed text-text-muted">
        {description}
      </p>
      <Button
        type="button"
        variant="link"
        className="mt-auto pt-3 self-start px-0"
        onClick={onAction}
      >
        {action} <Icon name="arrowRight" size={14} />
      </Button>
    </section>
  )
}

function EmptyState({
  title,
  action,
  onAction,
}: {
  title: string
  action?: string
  onAction?: () => void
}) {
  return (
    <div className="rounded-control bg-canvas p-6 text-center">
      <p className="font-semibold">{title}</p>
      {action && onAction && (
        <Button type="button" className="mt-4" onClick={onAction}>
          {action}
        </Button>
      )}
    </div>
  )
}

function isEligibleReadyDv(record: DvRecord) {
  return (
    record.stage === "Ready for Accounting Review" &&
    record.prerequisites.payrollExists &&
    record.prerequisites.payrollApprovalsComplete &&
    record.prerequisites.budgetDocumentExists &&
    record.prerequisites.budgetApprovalsComplete &&
    record.prerequisites.readyForDvRecorded
  )
}

export function AccountingDashboard({
  user,
  drafts,
  budgetDocuments = [],
  dvRecords,
  onCreateDraft,
  onPayroll,
  onDv,
}: DashboardProps) {
  const editableDrafts = drafts.filter(
    (draft) => draft.stage === "Draft" && !draft.locked,
  )
  const readyDvs = dvRecords.filter(isEligibleReadyDv)
  const recentDrafts = [...drafts]
    .sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""))
    .slice(0, 5)
  const dvPreview = [...dvRecords]
    .sort((a, b) => {
      const aReady = a.stage === "Ready for Accounting Review" ? 0 : 1
      const bReady = b.stage === "Ready for Accounting Review" ? 0 : 1
      if (aReady !== bReady) return aReady - bReady
      return (b.generatedAt ?? "").localeCompare(a.generatedAt ?? "")
    })
    .slice(0, 5)

  return (
    <div className="grid gap-6">
      <div className="flex flex-col gap-5 border-b border-border/80 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.09em] text-gold mb-1.5">
            <span
              className="inline-block size-1.5 rounded-full bg-gold"
              aria-hidden="true"
            />
            MSU–Naawan · Accounting Office
          </p>
          <p
            id="page-title"
            role="heading"
            aria-level={1}
            tabIndex={-1}
            className="text-2xl font-bold tracking-tight sm:text-[1.75rem] text-text"
          >
            Accounting Dashboard
          </p>
          <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-text-muted">
            Prepare payroll drafts from HR transmittals and check Disbursement
            Vouchers for Accountant certification · Welcome back,{" "}
            <span className="font-semibold text-text">{user}</span> (
            {currentDate.format(new Date())}).
          </p>
        </div>
        <Button type="button" onClick={onCreateDraft} className="shrink-0">
          <Icon name="plus" size={18} />
          Create Payroll Draft
        </Button>
      </div>

      <PayrollTimelineTracker
        highlightRole="Accounting"
        selectorLabel="Linked Payroll:"
        emptyTitle="No payroll batches created yet"
        emptyDescription="Each timeline tracks a single payroll batch. Create a Payroll Draft from an HR Transmittal to start tracking its 12-stage progress."
        items={[...drafts]
          .sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""))
          .map((draft): TrackablePayrollItem => {
            const bDoc = budgetDocuments.find((d) => d.payrollId === draft.id)
            const dv = dvRecords.find((d) => d.payrollId === draft.id)
            return {
              id: draft.id,
              label: `${draft.id} · ${draft.payrollTypeName} · ${draft.period} (${draft.fund})`,
              data: buildPayrollTimeline({
                reference: draft.id,
                payrollReference: draft.id,
                payrollType: draft.payrollTypeName,
                period: draft.period,
                fund: draft.fund,
                draftStage: draft.stage,
                budgetStage: bDoc?.stage,
                dvStage: dv?.stage,
                releaseStatus: dv?.releaseStatus,
                createdAt: draft.createdAt,
                createdBy: draft.createdBy,
                updatedAt: draft.updatedAt,
                returnRemarks:
                  dv?.returnInfo?.remarks ??
                  bDoc?.returnInfo?.remarks ??
                  draft.returnInfo?.remarks,
              }),
            }
          })}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <OverviewCard
          icon="clipboard"
          title="Payroll Drafts"
          count={editableDrafts.length}
          description="Payrolls currently being prepared in Payroll Management."
          action="Open Payroll Management"
          onAction={() => onPayroll()}
        />
        <OverviewCard
          icon="mail"
          title="DVs Ready for Review"
          count={readyDvs.length}
          description="Disbursement Vouchers ready to be checked and forwarded to the Accountant."
          action="Open Disbursement Vouchers"
          emphasized={readyDvs.length > 0}
          onAction={() =>
            readyDvs[0]
              ? onDv(readyDvs[0].id, "review")
              : onDv(undefined, "review")
          }
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="rounded-card bg-surface p-5 elevate sm:p-6">
          <SectionHeader
            title="Payroll Management"
            description="Recent payroll drafts and their preparation status."
            action="View All"
            onAction={() => onPayroll()}
          />
          {recentDrafts.length ? (
            <ul className="mt-5 divide-y divide-border rounded-control border border-border">
              {recentDrafts.map((draft) => (
                <li
                  key={draft.id}
                  className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                >
                  <div>
                    <p className="font-semibold">{draft.id}</p>
                    <p className="mt-1 text-sm">
                      {draft.payrollTypeName} · {draft.period}
                    </p>
                    <p className="mt-1 text-xs text-text-muted">
                      {draft.fund} · {draft.stageLabel ?? draft.stage}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="link"
                    onClick={() => onPayroll(draft.id)}
                  >
                    {draft.stage === "Draft"
                      ? "Continue Draft"
                      : "View Payroll"}
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-5">
              <EmptyState
                title="No payroll drafts are currently available."
                action="Create Payroll Draft"
                onAction={onCreateDraft}
              />
            </div>
          )}
        </section>

        <section className="rounded-card bg-surface p-5 elevate sm:p-6">
          <SectionHeader
            title="Disbursement Vouchers"
            description="Review vouchers under Ready for Review, preview Appendix 32, check, and forward to the Accountant."
            action="View All"
            onAction={() => onDv()}
          />
          {dvPreview.length ? (
            <ul className="mt-5 divide-y divide-border rounded-control border border-border">
              {dvPreview.map((record) => {
                const view: DvView =
                  record.stage === "Ready for Accounting Review"
                    ? "review"
                    : record.stage === "Returned to Accounting"
                      ? "return"
                      : "progress"
                return (
                  <li
                    key={record.id}
                    className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                  >
                    <div>
                      <p className="font-semibold">{record.id}</p>
                      <p className="mt-1 text-sm">
                        {record.payrollId} ·{" "}
                        {record.amount === null
                          ? "Amount unavailable"
                          : peso.format(record.amount)}
                      </p>
                      <p className="mt-1 text-xs text-text-muted">
                        {record.stage} · {record.currentHolder}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="link"
                      onClick={() => onDv(record.id, view)}
                    >
                      {view === "review"
                        ? "Review DV"
                        : view === "return"
                          ? "Review Return"
                          : "View Progress"}
                    </Button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <div className="mt-5">
              <EmptyState
                title="No Disbursement Vouchers currently require Accounting review."
                action="Open Disbursement Vouchers"
                onAction={() => onDv()}
              />
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
