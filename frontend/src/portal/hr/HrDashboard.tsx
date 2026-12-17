import type { ReactNode } from 'react'
import { Button, Icon, type IconName } from '../../MsuPayroll'
import { payrollConfig, type HrEmployee } from './hrData'
import type { AttendanceModuleState } from './attendanceData'
import type { VerificationSubmission } from './DocumentVerification'
import type { TransmittalRecord } from './Transmittals'
import type { PayrollDraft } from '../accounting/payrollData'
import type { BudgetDocument } from '../budget/budgetData'
import type { DvRecord } from '../accounting/dvData'
import {
  PayrollTimelineTracker,
  buildPayrollTimeline,
  buildSubmissionTimeline,
  type TrackablePayrollItem,
} from '../shared/PayrollTimeline'
import { PortalPageHeader } from '../shared/PortalUi'

const issued = new Intl.DateTimeFormat('en-PH', { year: 'numeric', month: 'short', day: 'numeric' })

function Preview({
  id, icon, title, description, count, countLabel, onViewAll, children,
}: {
  id: string
  icon: IconName
  title: string
  description: string
  count?: number
  countLabel?: string
  onViewAll: () => void
  children: ReactNode
}) {
  return (
    <section aria-labelledby={id} className="msu-kpi-card flex flex-col overflow-hidden rounded-card bg-surface">
      <div className="flex items-start gap-3 border-b border-border p-5">
        <span className="grid size-10 shrink-0 place-items-center rounded-control bg-primary/10 text-primary"><Icon name={icon} size={19} /></span>
        <div className="min-w-0 flex-1">
          <p id={id} role="heading" aria-level={2} className="text-base font-semibold leading-snug">{title}</p>
          <p className="mt-0.5 text-sm text-text-muted">{description}</p>
        </div>
        {count !== undefined && (
          <span className="shrink-0 rounded-full bg-info-soft px-2.5 py-1 text-xs font-semibold text-primary">{count} {countLabel}</span>
        )}
      </div>
      <div className="flex-1">{children}</div>
      <div className="border-t border-border p-3">
        <Button type="button" variant="link" onClick={onViewAll} className="w-full justify-center">
          Open {title}<span className="sr-only"> {title}</span> <Icon name="arrowRight" size={16} />
        </Button>
      </div>
    </section>
  )
}

const Empty = ({ children }: { children: ReactNode }) => <p className="px-5 py-8 text-center text-sm text-text-muted">{children}</p>
const rows = 'divide-y divide-border'

function Pair({ name, id }: { name: string; id: string }) {
  return <><p className="text-sm font-semibold leading-snug">{name}</p><p className="text-xs text-text-muted">{id}</p></>
}

export function HrDashboard({
  employees,
  submissions,
  transmittals,
  payrollDrafts = [],
  budgetDocuments = [],
  dvRecords = [],
  onNavigate,
}: {
  employees: HrEmployee[]
  submissions: VerificationSubmission[]
  attendance?: AttendanceModuleState
  transmittals: TransmittalRecord[]
  payrollDrafts?: PayrollDraft[]
  budgetDocuments?: BudgetDocument[]
  dvRecords?: DvRecord[]
  onNavigate: (page: string, tab?: string) => void
}) {
  const nameOf = (employeeId: string) => employees.find((item) => item.employeeId === employeeId)?.name ?? employeeId
  const toVerify = submissions.filter((item) => item.status === 'Validated').sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
  const transmitted = new Set(transmittals.flatMap((record) => record.included.map((item) => item.submissionId)))
  const ready = submissions.filter((item) => item.status === 'Verified' && !transmitted.has(item.id))
  const recentTransmittals = [...transmittals].sort((a, b) => b.issuedAt.localeCompare(a.issuedAt)).slice(0, 3)

  const coveredSubmissionIds = new Set(
    payrollDrafts.flatMap((d) => d.includedSubmissionIds ?? []),
  )
  const timelineItems: TrackablePayrollItem[] = [
    ...[...payrollDrafts]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((draft): TrackablePayrollItem => {
        const bDoc = budgetDocuments.find((d) => d.payrollId === draft.id)
        const dv = dvRecords.find((d) => d.payrollId === draft.id)
        return {
          id: `pay-${draft.id}`,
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
      }),
    ...[...submissions]
      .filter((sub) => !coveredSubmissionIds.has(sub.id))
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
      .map((sub): TrackablePayrollItem => {
        const emp = employees.find((e) => e.employeeId === sub.employeeId)
        const pType = payrollConfig(sub.payrollTypeId)?.name ?? sub.payrollTypeId
        const tr = transmittals.find((t) =>
          t.included.some((inc) => inc.submissionId === sub.id),
        )
        return {
          id: `sub-${sub.id}`,
          label: `${sub.id} · ${nameOf(sub.employeeId)} · ${pType} · ${sub.period} (${sub.status})`,
          data: buildSubmissionTimeline({
            reference: sub.id,
            payrollType: pType,
            period: sub.period,
            fund: tr?.fund ?? emp?.fundSource,
            subjectLabel: nameOf(sub.employeeId),
            status: sub.status,
            submittedAt: sub.submittedAt,
            submittedBy: nameOf(sub.employeeId),
            supervisorDecisionAt: sub.supervisorValidation.validatedAt,
            supervisorName: sub.supervisorValidation.supervisor,
            supervisorRemarks: sub.supervisorValidation.remarks,
            hrDecisionAt: sub.hrDecision?.reviewedAt,
            hrReviewer: sub.hrDecision?.reviewedBy,
            hrRemarks: sub.hrDecision?.remarks,
            transmittedAt: tr?.issuedAt,
            transmittalId: tr?.id,
            returnRemarks: sub.hrDecision?.remarks,
          }),
        }
      }),
  ]

  return (
    <div className="grid gap-6 font-sans">
      <PortalPageHeader
        eyebrow="MSU–Naawan · Human Resource Office"
        title="HR Dashboard"
        subtitle="Verify Supervisor-validated employee submissions and issue electronic transmittals to Accounting."
      />
      <PayrollTimelineTracker
        highlightRole="HR Office"
        selectorLabel="Linked Payroll / Submission:"
        emptyTitle="No payroll or submission records yet"
        emptyDescription="Each timeline tracks a specific payroll or employee submission across all 12 stages."
        items={timelineItems}
      />

      <div className="grid gap-6 xl:grid-cols-2">
        <Preview id="dash-verification" icon="check" title="Document Verification" description="Supervisor-validated submissions awaiting HR verification." count={toVerify.length} countLabel="awaiting" onViewAll={() => onNavigate('verification', 'verify')}>
          {toVerify.length === 0 ? <Empty>No submissions awaiting HR verification.</Empty> : (
            <ul className={rows}>
              {toVerify.slice(0, 4).map((submission) => (
                <li key={submission.id} className="p-4 sm:px-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div><Pair name={nameOf(submission.employeeId)} id={submission.employeeId} /></div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary"><Icon name="check" size={13} /> {submission.status}</span>
                  </div>
                  <p className="mt-2 text-sm leading-snug">{payrollConfig(submission.payrollTypeId)?.name ?? submission.payrollTypeId}</p>
                  <p className="mt-0.5 text-xs text-text-muted">{submission.period} · {submission.id}</p>
                </li>
              ))}
            </ul>
          )}
        </Preview>

        <Preview id="dash-transmittals" icon="link" title="Transmittals" description="Verified submissions ready for electronic transmittal to Accounting." count={ready.length} countLabel="ready" onViewAll={() => onNavigate('transmittals')}>
          <div className="p-4 sm:px-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">Ready for Transmittal</p>
            {ready.length === 0 ? <p className="mt-2 text-sm text-text-muted">No submissions ready for transmittal.</p> : (
              <ul className="mt-2 grid gap-2">
                {ready.slice(0, 3).map((submission) => (
                  <li key={submission.id} className="rounded-control bg-canvas p-3 text-sm">
                    <p className="font-medium leading-snug">{payrollConfig(submission.payrollTypeId)?.name ?? submission.payrollTypeId}</p>
                    <p className="mt-0.5 text-xs text-text-muted">{submission.period} · {employees.find((item) => item.employeeId === submission.employeeId)?.fundSource ?? 'F01'} · {nameOf(submission.employeeId)}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="border-t border-border p-4 sm:px-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">Recently Issued</p>
            {recentTransmittals.length === 0 ? <p className="mt-2 text-sm text-text-muted">No electronic transmittals issued yet.</p> : (
              <ul className="mt-2 grid gap-2">
                {recentTransmittals.map((record) => (
                  <li key={record.id} className="rounded-control bg-canvas p-3 text-sm">
                    <div className="flex flex-wrap justify-between gap-2"><p className="font-medium">{record.id}</p><p className="text-xs text-text-muted">{issued.format(new Date(record.issuedAt))}</p></div>
                    <p className="mt-0.5 text-xs text-text-muted">{record.payrollTypeName} · {record.included.length} employee{record.included.length === 1 ? '' : 's'}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Preview>
      </div>
    </div>
  )
}
