import clsx from "clsx"
import { useState } from "react"
import { Icon, StatusBadge } from "../../MsuPayroll"

export type PayrollStageId =
  | "employee-submission"
  | "supervisor-validation"
  | "hr-verification"
  | "hr-transmittal"
  | "payroll-preparation"
  | "cost-center-payroll"
  | "budget-oras"
  | "cost-center-budget"
  | "dv-preparation"
  | "accountant-review"
  | "chancellor-approval"
  | "cashier-release"

export type PayrollStageState = "completed" | "current" | "returned" | "upcoming"

export type PayrollStageDefinition = {
  id: PayrollStageId
  step: number
  label: string
  shortLabel: string
  owner: string
  handoffTo: string
  description: string
}

export const PAYROLL_LIFECYCLE_STAGES: PayrollStageDefinition[] = [
  {
    id: "employee-submission",
    step: 1,
    label: "Employee Submission",
    shortLabel: "Submitted",
    owner: "Employee",
    handoffTo: "Immediate Supervisor",
    description:
      "Employee prepares and submits required payroll supporting documents (DTR, Leave, Appointment).",
  },
  {
    id: "supervisor-validation",
    step: 2,
    label: "Supervisor Validation",
    shortLabel: "Supervisor",
    owner: "Immediate Supervisor",
    handoffTo: "HR Office",
    description:
      "Immediate Supervisor reviews completeness and validates the submission or returns it for correction.",
  },
  {
    id: "hr-verification",
    step: 3,
    label: "HR Verification",
    shortLabel: "HR Verify",
    owner: "HR Office",
    handoffTo: "HR Office (Transmittals)",
    description:
      "HR Office verifies documents against employment records and attendance/leave logs.",
  },
  {
    id: "hr-transmittal",
    step: 4,
    label: "HR Transmittal",
    shortLabel: "Transmitted",
    owner: "HR Office",
    handoffTo: "Accounting Office",
    description:
      "HR Office packages verified employee records into an official transmittal to Accounting.",
  },
  {
    id: "payroll-preparation",
    step: 5,
    label: "Payroll Preparation",
    shortLabel: "Payroll Prep",
    owner: "Accounting Office",
    handoffTo: "Cost Center Signatory",
    description:
      "Accounting creates the payroll batch, computes gross pay, deductions, and net pay, and marks it for approval.",
  },
  {
    id: "cost-center-payroll",
    step: 6,
    label: "Cost Center Payroll Approval",
    shortLabel: "CC Payroll",
    owner: "Cost Center Signatory",
    handoffTo: "Budget Office",
    description:
      "Cost Center Signatory reviews and approves the computed payroll batch for budget processing.",
  },
  {
    id: "budget-oras",
    step: 7,
    label: "ORAS / BURAS Preparation",
    shortLabel: "ORAS/BURAS",
    owner: "Budget Office",
    handoffTo: "Cost Center Signatory",
    description:
      "Budget Office prepares obligation (ORAS) or budget utilization (BURAS) documents for the approved payroll.",
  },
  {
    id: "cost-center-budget",
    step: 8,
    label: "Cost Center Budget Approval",
    shortLabel: "CC Budget",
    owner: "Cost Center Signatory",
    handoffTo: "Accounting Office",
    description:
      "Cost Center Signatory certifies and approves the ORAS / BURAS document so a Disbursement Voucher can be prepared.",
  },
  {
    id: "dv-preparation",
    step: 9,
    label: "Disbursement Voucher Prep",
    shortLabel: "DV Prep",
    owner: "Accounting Office",
    handoffTo: "Accountant",
    description:
      "Accounting prepares and checks the Disbursement Voucher (DV) and forwards it to the Accountant.",
  },
  {
    id: "accountant-review",
    step: 10,
    label: "Accountant Review",
    shortLabel: "Accountant",
    owner: "Accountant",
    handoffTo: "Office of the Chancellor",
    description:
      "Accountant reviews and certifies the Disbursement Voucher before executive approval.",
  },
  {
    id: "chancellor-approval",
    step: 11,
    label: "Chancellor Approval",
    shortLabel: "Chancellor",
    owner: "Office of the Chancellor",
    handoffTo: "Cashier",
    description:
      "Office of the Chancellor grants final approval and generates the downstream release bundle.",
  },
  {
    id: "cashier-release",
    step: 12,
    label: "Cashier Release & Payslip",
    shortLabel: "Released",
    owner: "Cashier",
    handoffTo: "Employee (My Payslips)",
    description:
      "Cashier verifies bank/ADA documents, marks payroll Released, and publishes official employee payslips.",
  },
]

export type PayrollTimelineStage = PayrollStageDefinition & {
  state: PayrollStageState
  actor?: string
  timestamp?: string
  note?: string
}

export type PayrollTimelineData = {
  reference?: string
  title?: string
  stages: PayrollTimelineStage[]
  currentHolder: string
  nextHandoff: string
  returnedReason?: string
}

type StageOverride = Partial<
  Pick<PayrollTimelineStage, "state" | "actor" | "timestamp" | "note">
>

export function buildTimelineFromStageIndex(
  activeIndex: number,
  options?: {
    reference?: string
    title?: string
    completedAll?: boolean
    returned?: boolean
    returnedReason?: string
    currentHolder?: string
    nextHandoff?: string
    overrides?: Partial<Record<PayrollStageId, StageOverride>>
  },
): PayrollTimelineData {
  const clamped = Math.max(
    0,
    Math.min(PAYROLL_LIFECYCLE_STAGES.length - 1, activeIndex),
  )
  const completedAll = Boolean(options?.completedAll)
  const returned = Boolean(options?.returned)

  const stages: PayrollTimelineStage[] = PAYROLL_LIFECYCLE_STAGES.map(
    (def, index) => {
      let state: PayrollStageState = "upcoming"
      if (completedAll) {
        state = "completed"
      } else if (index < clamped) {
        state = "completed"
      } else if (index === clamped) {
        state = returned ? "returned" : "current"
      }
      const override = options?.overrides?.[def.id]
      return {
        ...def,
        state: override?.state ?? state,
        actor: override?.actor,
        timestamp: override?.timestamp,
        note: override?.note,
      }
    },
  )

  const activeStage = stages[clamped]
  const defaultHolder = completedAll
    ? "Completed — Payslip Published to Employee"
    : returned
      ? `Returned to ${activeStage.owner}`
      : activeStage.owner
  const defaultNext = completedAll
    ? "Process Complete"
    : returned
      ? `Resubmit to ${activeStage.handoffTo}`
      : activeStage.handoffTo

  return {
    reference: options?.reference,
    title: options?.title,
    stages,
    currentHolder: options?.currentHolder ?? defaultHolder,
    nextHandoff: options?.nextHandoff ?? defaultNext,
    returnedReason: options?.returnedReason,
  }
}

export function buildSubmissionTimeline(params: {
  reference?: string
  status: string
  submittedAt?: string
  submittedBy?: string
  supervisorDecisionAt?: string
  supervisorName?: string
  supervisorRemarks?: string
  hrDecisionAt?: string
  hrReviewer?: string
  hrRemarks?: string
  transmittedAt?: string
  transmittalId?: string
  payrollStage?: string
  dvStage?: string
  releasedAt?: string
  returnedBy?: string
  returnRemarks?: string
}): PayrollTimelineData {
  const { status } = params
  let activeIndex = 1 // Waiting on Supervisor Validation by default once submitted
  let returned = false
  let completedAll = false

  if (params.releasedAt || status === "Released" || status === "Completed") {
    activeIndex = 11
    completedAll = true
  } else if (params.dvStage === "Awaiting Chancellor Review") {
    activeIndex = 10
  } else if (params.dvStage === "Awaiting Accountant Review") {
    activeIndex = 9
  } else if (params.dvStage) {
    activeIndex = 8
  } else if (params.payrollStage === "For Approval") {
    activeIndex = 5
  } else if (params.payrollStage === "Completed") {
    activeIndex = 6
  } else if (params.payrollStage) {
    activeIndex = 4
  } else if (status === "Transmitted") {
    activeIndex = 4 // Now with Accounting Payroll Preparation
  } else if (status === "Verified") {
    activeIndex = 3 // Ready for HR Transmittal
  } else if (status === "Validated" || status === "For HR Verification") {
    activeIndex = 2 // Waiting on HR Verification
  } else if (status === "Returned") {
    activeIndex = 0 // Returned to Employee for correction
    returned = true
  } else {
    activeIndex = 1 // Submitted -> Waiting on Immediate Supervisor
  }

  return buildTimelineFromStageIndex(activeIndex, {
    reference: params.reference,
    completedAll,
    returned,
    returnedReason: params.returnRemarks,
    overrides: {
      "employee-submission": {
        state: returned ? "returned" : "completed",
        actor: params.submittedBy,
        timestamp: params.submittedAt,
        note: returned
          ? params.returnRemarks ?? "Returned for correction and resubmission."
          : "Documents submitted for review.",
      },
      "supervisor-validation": params.supervisorDecisionAt
        ? {
            actor: params.supervisorName,
            timestamp: params.supervisorDecisionAt,
            note: params.supervisorRemarks,
          }
        : undefined,
      "hr-verification": params.hrDecisionAt
        ? {
            actor: params.hrReviewer,
            timestamp: params.hrDecisionAt,
            note: params.hrRemarks,
          }
        : undefined,
      "hr-transmittal": params.transmittedAt
        ? {
            timestamp: params.transmittedAt,
            note: params.transmittalId
              ? `Included in transmittal ${params.transmittalId}.`
              : "Transmitted to Accounting Office.",
          }
        : undefined,
      "cashier-release": params.releasedAt
        ? {
            state: "completed",
            timestamp: params.releasedAt,
            note: "Payroll released and employee payslip published.",
          }
        : undefined,
    },
  })
}

export function buildPayrollTimeline(params: {
  reference?: string
  draftStage: string
  budgetStage?: string
  dvStage?: string
  releaseStatus?: string
  createdAt?: string
  createdBy?: string
  updatedAt?: string
  returnRemarks?: string
}): PayrollTimelineData {
  let activeIndex = 4
  let returned = false
  let completedAll = false

  if (params.releaseStatus === "Released") {
    activeIndex = 11
    completedAll = true
  } else if (
    params.dvStage === "Chancellor Approved" ||
    params.releaseStatus === "Ready for Release"
  ) {
    activeIndex = 11
  } else if (params.dvStage === "Awaiting Chancellor Review") {
    activeIndex = 10
  } else if (params.dvStage === "Awaiting Accountant Review") {
    activeIndex = 9
  } else if (
    params.dvStage === "Returned to Accounting" ||
    params.dvStage === "Returned"
  ) {
    activeIndex = 8
    returned = true
  } else if (params.dvStage) {
    activeIndex = 8
  } else if (params.budgetStage === "Ready for DV") {
    activeIndex = 8
  } else if (params.budgetStage === "Awaiting Cost Center Approval") {
    activeIndex = 7
  } else if (params.budgetStage === "Returned to Budget Office") {
    activeIndex = 6
    returned = true
  } else if (params.budgetStage === "Draft") {
    activeIndex = 6
  } else if (params.draftStage === "Completed") {
    activeIndex = 6 // Approved by Cost Center -> Ready for Budget ORAS/BURAS
  } else if (params.draftStage === "For Approval") {
    activeIndex = 5 // Waiting on Cost Center Payroll Approval
  } else if (params.draftStage === "Returned") {
    activeIndex = 4 // Returned to Accounting Payroll Preparation
    returned = true
  } else {
    activeIndex = 4 // Draft or Computed in Accounting
  }

  return buildTimelineFromStageIndex(activeIndex, {
    reference: params.reference,
    completedAll,
    returned,
    returnedReason: params.returnRemarks,
    overrides: {
      "payroll-preparation": {
        actor: params.createdBy,
        timestamp: params.createdAt,
        note:
          params.draftStage === "Returned"
            ? params.returnRemarks
            : `Payroll draft status: ${params.draftStage}.`,
      },
    },
  })
}

export function buildCostCenterTimeline(params: {
  reference?: string
  documentType: "Payroll" | "ORAS" | "BURAS" | string
  state: "Pending" | "Approved" | "Returned" | string
  actor?: string
  timestamp?: string
  remarks?: string
}): PayrollTimelineData {
  const isPayroll = params.documentType === "Payroll"
  if (isPayroll) {
    if (params.state === "Approved") {
      return buildTimelineFromStageIndex(6, {
        reference: params.reference,
        overrides: {
          "cost-center-payroll": {
            state: "completed",
            actor: params.actor,
            timestamp: params.timestamp,
            note: "Approved and forwarded to Budget Office for ORAS / BURAS preparation.",
          },
        },
      })
    }
    if (params.state === "Returned") {
      return buildTimelineFromStageIndex(4, {
        reference: params.reference,
        returned: true,
        returnedReason: params.remarks,
        overrides: {
          "payroll-preparation": {
            state: "returned",
            actor: params.actor,
            timestamp: params.timestamp,
            note: params.remarks ?? "Returned by Cost Center Signatory.",
          },
        },
      })
    }
    return buildTimelineFromStageIndex(5, {
      reference: params.reference,
      overrides: {
        "cost-center-payroll": {
          state: "current",
          note: "Awaiting Cost Center Signatory approval.",
        },
      },
    })
  }

  // ORAS / BURAS
  if (params.state === "Approved") {
    return buildTimelineFromStageIndex(8, {
      reference: params.reference,
      overrides: {
        "cost-center-budget": {
          state: "completed",
          actor: params.actor,
          timestamp: params.timestamp,
          note: "Approved and forwarded to Accounting for Disbursement Voucher preparation.",
        },
      },
    })
  }
  if (params.state === "Returned") {
    return buildTimelineFromStageIndex(6, {
      reference: params.reference,
      returned: true,
      returnedReason: params.remarks,
      overrides: {
        "budget-oras": {
          state: "returned",
          actor: params.actor,
          timestamp: params.timestamp,
          note: params.remarks ?? "Returned to Budget Office for revision.",
        },
      },
    })
  }
  return buildTimelineFromStageIndex(7, {
    reference: params.reference,
    overrides: {
      "cost-center-budget": {
        state: "current",
        note: "Awaiting Cost Center Signatory certification of ORAS / BURAS.",
      },
    },
  })
}

export function buildBudgetTimeline(params: {
  reference?: string
  stage: string
  updatedAt?: string
  returnRemarks?: string
  hasDv?: boolean
  released?: boolean
}): PayrollTimelineData {
  let activeIndex = 6
  let returned = false
  let completedAll = false

  if (params.released) {
    activeIndex = 11
    completedAll = true
  } else if (params.stage === "Ready for DV") {
    activeIndex = 8
  } else if (params.stage === "Awaiting Cost Center Approval") {
    activeIndex = 7
  } else if (params.stage === "Returned to Budget Office") {
    activeIndex = 6
    returned = true
  } else {
    activeIndex = 6
  }

  return buildTimelineFromStageIndex(activeIndex, {
    reference: params.reference,
    completedAll,
    returned,
    returnedReason: params.returnRemarks,
    overrides: {
      "budget-oras": {
        timestamp: params.updatedAt,
        note:
          params.stage === "Returned to Budget Office"
            ? params.returnRemarks
            : `Budget document stage: ${params.stage}.`,
      },
    },
  })
}

export function buildDvTimeline(params: {
  reference?: string
  stage: string
  releaseStatus?: string
  preparedAt?: string
  forwardedAt?: string
  chancellorApprovedAt?: string
  returnRemarks?: string
}): PayrollTimelineData {
  let activeIndex = 8
  let returned = false
  let completedAll = false

  if (params.releaseStatus === "Released") {
    activeIndex = 11
    completedAll = true
  } else if (
    params.stage === "Chancellor Approved" ||
    params.stage === "Approved" ||
    params.stage === "Ready for Release"
  ) {
    activeIndex = 11
  } else if (params.stage === "Awaiting Chancellor Review") {
    activeIndex = 10
  } else if (params.stage === "Awaiting Accountant Review") {
    activeIndex = 9
  } else if (
    params.stage === "Returned" ||
    params.stage === "Returned to Accounting"
  ) {
    activeIndex = 8
    returned = true
  } else {
    activeIndex = 8
  }

  return buildTimelineFromStageIndex(activeIndex, {
    reference: params.reference,
    completedAll,
    returned,
    returnedReason: params.returnRemarks,
    overrides: {
      "dv-preparation": {
        timestamp: params.forwardedAt ?? params.preparedAt,
        note:
          returned && params.returnRemarks
            ? params.returnRemarks
            : "Disbursement Voucher checked and routed.",
      },
      "chancellor-approval": params.chancellorApprovedAt
        ? {
            timestamp: params.chancellorApprovedAt,
            note: "Approved by Office of the Chancellor.",
          }
        : undefined,
    },
  })
}

export function buildCashierTimeline(params: {
  reference?: string
  processingState: string
  chancellorApprovedAt?: string
  releasedAt?: string
  releasedBy?: string
}): PayrollTimelineData {
  const isReleased = params.processingState === "Released"
  return buildTimelineFromStageIndex(11, {
    reference: params.reference,
    completedAll: isReleased,
    currentHolder: isReleased
      ? "Completed — Released & Payslips Published"
      : "Cashier Office — Final Verification & Release",
    nextHandoff: isReleased
      ? "Process Complete"
      : "Employee (My Payslips)",
    overrides: {
      "chancellor-approval": {
        state: "completed",
        timestamp: params.chancellorApprovedAt,
        note: "Approved and downstream bundle delivered to Cashier.",
      },
      "cashier-release": {
        state: isReleased ? "completed" : "current",
        actor: params.releasedBy,
        timestamp: params.releasedAt,
        note: isReleased
          ? "Payroll marked Released; payslips published to employees."
          : `Status: ${params.processingState}.`,
      },
    },
  })
}

export function buildPayslipTimeline(params: {
  reference?: string
  releasedAt?: string
  period?: string
}): PayrollTimelineData {
  return buildTimelineFromStageIndex(11, {
    reference: params.reference,
    completedAll: true,
    overrides: {
      "cashier-release": {
        state: "completed",
        timestamp: params.releasedAt,
        note: params.period
          ? `Payroll for ${params.period} released and payslip published.`
          : "Payroll released and payslip published.",
      },
    },
  })
}

export function buildRoleOverviewTimeline(role: string): PayrollTimelineData {
  const roleStageMap: Record<string, number> = {
    Employee: 0,
    "Immediate Supervisor": 1,
    "HR Office": 2,
    Accounting: 4,
    "Cost Center Signatory": 5,
    "Budget Office": 6,
    Accountant: 9,
    "Office of the Chancellor": 10,
    Cashier: 11,
    "System Administrator": 0,
  }
  const idx = roleStageMap[role] ?? 0
  const stages: PayrollTimelineStage[] = PAYROLL_LIFECYCLE_STAGES.map((def) => ({
    ...def,
    state:
      role === "System Administrator"
        ? "completed"
        : def.owner === role ||
            (role === "Accounting" && def.owner === "Accounting Office") ||
            (role === "Employee" && def.id === "cashier-release")
          ? "current"
          : def.step - 1 < idx
            ? "completed"
            : "upcoming",
  }))

  const active = PAYROLL_LIFECYCLE_STAGES[idx]
  return {
    title: "End-to-End Payroll Process Timeline",
    stages,
    currentHolder:
      role === "System Administrator"
        ? "All 9 Operational Roles (Stages 1–12)"
        : `${role} (Stage ${active.step} of 12)`,
    nextHandoff:
      role === "System Administrator"
        ? "Full Lifecycle Oversight"
        : active.handoffTo,
  }
}

const ROLE_GUIDE: Record<string, { action: string; nextRole: string }> = {
  Employee: {
    action:
      "Open My Submissions → click New Submission → upload your DTR/FSR and Submit. After Cashier releases payroll, view your payslip in My Payslips.",
    nextRole: "Immediate Supervisor (Alex Rivera)",
  },
  "Immediate Supervisor": {
    action:
      "Open Pending Submissions → click Review on a submitted employee record → go to Supervisor Decision → click Validate Submission.",
    nextRole: "HR Office (Ana Villanueva)",
  },
  "HR Office": {
    action:
      "1) Open Document Verification → click Verify on validated submissions. 2) Open Transmittals → select verified records → Issue Transmittal to Accounting.",
    nextRole: "Accounting (Jose Dela Cruz)",
  },
  Accounting: {
    action:
      "First pass (Stage 5): Open Payroll Management → Create Payroll Draft → Generate Draft → Mark for Approval. Second pass (Stage 9, after Budget): Open Disbursement Vouchers → Mark as Checked → Forward to Accountant.",
    nextRole:
      "Cost Center Signatory (Elena Torres) after Payroll, or Accountant after DV",
  },
  "Cost Center Signatory": {
    action:
      "Open Pending Approvals → open the pending Payroll (Stage 6) or ORAS/BURAS (Stage 8) → review details → click Approve.",
    nextRole:
      "Budget Office (Marco Lim) after Payroll, or Accounting (Jose Dela Cruz) after ORAS/BURAS",
  },
  "Budget Office": {
    action:
      "Open Approved Payrolls → click Prepare ORAS/BURAS → review the pre-filled amount & particulars → Forward for Cost Center Approval.",
    nextRole: "Cost Center Signatory (Elena Torres)",
  },
  Accountant: {
    action:
      "Open DV Review → select the forwarded Disbursement Voucher → review journal & supporting documents → click Approve DV.",
    nextRole: "Office of the Chancellor (Teresa Navarro)",
  },
  "Office of the Chancellor": {
    action:
      "Open DV Review → select the Accountant-approved DV → click Approve DV to generate the release bundle for the Cashier.",
    nextRole: "Cashier (Carlo Aquino)",
  },
  Cashier: {
    action:
      "Open Payroll Release → select the Ready for Release payroll → check the release acknowledgments → click Mark as Released to publish Employee Payslips.",
    nextRole: "Employee (Maria Santos · My Payslips)",
  },
  "System Administrator": {
    action:
      "Manage system accounts in User Management, configure payroll document rules in Payroll Configuration, and review activity in Audit Logs.",
    nextRole: "All Operational Roles (Stages 1–12)",
  },
}

function formatShortTime(value?: string) {
  if (!value) return undefined
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value
  return parsed.toLocaleString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  })
}

export function PayrollTimeline({
  data,
  variant = "compact",
  highlightRole,
  className,
}: {
  data: PayrollTimelineData
  variant?: "compact" | "detailed"
  highlightRole?: string
  className?: string
}) {
  const [expanded, setExpanded] = useState(variant === "detailed")
  const completedCount = data.stages.filter((s) => s.state === "completed").length
  const returnedStage = data.stages.find((s) => s.state === "returned")
  const currentStage =
    returnedStage ??
    data.stages.find((s) => s.state === "current") ??
    data.stages[data.stages.length - 1]

  const isRoleStage = (owner: string, id: PayrollStageId) => {
    if (!highlightRole) return false
    if (owner === highlightRole) return true
    if (highlightRole === "Accounting" && owner === "Accounting Office")
      return true
    if (highlightRole === "Employee" && id === "cashier-release") return true
    return false
  }

  return (
    <section
      aria-label={data.title ?? "End-to-End Payroll Process Timeline"}
      className={clsx(
        "elevate rounded-card bg-surface p-4 sm:p-5 grid gap-4",
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm sm:text-base font-semibold text-text">
              {data.title ?? "End-to-End Payroll Process Timeline"}
            </h2>
            {data.reference && (
              <span className="rounded-full bg-canvas border border-border px-2.5 py-0.5 text-xs font-medium text-text-muted tabular-nums">
                {data.reference}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs sm:text-sm text-text-muted">
            <span className="font-medium text-text">
              Stage {currentStage.step} of {data.stages.length}
            </span>{" "}
            · Currently with:{" "}
            <span className="font-medium text-text">{data.currentHolder}</span>{" "}
            · Next:{" "}
            <span className="font-medium text-text">{data.nextHandoff}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {returnedStage ? (
            <StatusBadge tone="danger" icon="alert">
              Returned for Correction
            </StatusBadge>
          ) : completedCount === data.stages.length ? (
            <StatusBadge tone="success" icon="check">
              Completed (12/12)
            </StatusBadge>
          ) : (
            <StatusBadge tone="info" icon="clock">
              {completedCount}/{data.stages.length} Completed
            </StatusBadge>
          )}
          {variant === "compact" && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="text-xs font-semibold text-primary hover:underline underline-offset-4 px-2 py-1 rounded-control cursor-pointer"
            >
              {expanded ? "Hide step details" : "View all 12 steps"}
            </button>
          )}
        </div>
      </div>

      {/* Horizontal 12-stage progress rail */}
      <div className="overflow-x-auto pb-1">
        <ol className="grid grid-cols-12 min-w-[740px] gap-1.5">
          {data.stages.map((stage, idx) => {
            const mine = isRoleStage(stage.owner, stage.id)
            const barClass =
              stage.state === "completed"
                ? "bg-success"
                : stage.state === "returned"
                  ? "bg-danger"
                  : stage.state === "current"
                    ? "bg-primary"
                    : "bg-border"
            const dotClass =
              stage.state === "completed"
                ? "bg-success text-white border-success"
                : stage.state === "returned"
                  ? "bg-danger text-white border-danger"
                  : stage.state === "current"
                    ? "bg-accent text-on-accent border-primary ring-2 ring-primary/25"
                    : "bg-canvas text-text-muted border-border-strong"

            return (
              <li
                key={stage.id}
                className="flex flex-col items-center text-center min-w-0"
              >
                <div className="w-full flex items-center">
                  <div
                    className={clsx(
                      "h-0.5 flex-1",
                      idx === 0 ? "opacity-0" : barClass,
                    )}
                  />
                  <span
                    className={clsx(
                      "size-6 rounded-full border text-[0.6875rem] font-bold grid place-items-center shrink-0 tabular-nums",
                      dotClass,
                    )}
                    title={`${stage.step}. ${stage.label} (${stage.owner})`}
                  >
                    {stage.state === "completed" ? (
                      <Icon name="check" size={12} />
                    ) : stage.state === "returned" ? (
                      <Icon name="alert" size={12} />
                    ) : (
                      stage.step
                    )}
                  </span>
                  <div
                    className={clsx(
                      "h-0.5 flex-1",
                      idx === data.stages.length - 1 ? "opacity-0" : barClass,
                    )}
                  />
                </div>
                <p
                  className={clsx(
                    "mt-1.5 text-[0.6875rem] leading-tight truncate w-full px-0.5",
                    stage.state === "current" || stage.state === "returned"
                      ? "font-semibold text-text"
                      : stage.state === "completed"
                        ? "font-medium text-text"
                        : "text-text-muted",
                  )}
                  title={`${stage.label} — ${stage.owner}`}
                >
                  {stage.shortLabel}
                </p>
                <p
                  className="text-[0.625rem] text-text-muted truncate w-full px-0.5"
                  title={stage.owner}
                >
                  {mine ? "Your step" : stage.owner.replace("Office of the ", "")}
                </p>
              </li>
            )
          })}
        </ol>
      </div>

      {data.returnedReason && returnedStage && (
        <div className="rounded-control bg-danger-soft border border-danger/25 px-3.5 py-2.5 text-xs text-danger">
          <span className="font-semibold">Return Remarks:</span>{" "}
          {data.returnedReason}
        </div>
      )}

      {highlightRole && ROLE_GUIDE[highlightRole] && (
        <div className="rounded-control bg-info-soft/70 border border-primary/20 px-3.5 py-2.5 text-xs leading-relaxed text-text flex flex-wrap items-center justify-between gap-2">
          <p className="min-w-0 flex-1">
            <span className="font-semibold text-primary">What to do here:</span>{" "}
            {ROLE_GUIDE[highlightRole].action}
          </p>
          <span className="shrink-0 rounded-full bg-surface border border-border px-2.5 py-0.5 text-[0.6875rem] font-medium text-text-muted">
            Next: {ROLE_GUIDE[highlightRole].nextRole}
          </span>
        </div>
      )}

      {/* Detailed 12-stage breakdown */}
      {expanded && (
        <ol className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 pt-2 border-t border-border">
          {data.stages.map((stage) => {
            const mine = isRoleStage(stage.owner, stage.id)
            const tone: "success" | "danger" | "info" | "warning" =
              stage.state === "completed"
                ? "success"
                : stage.state === "returned"
                  ? "danger"
                  : stage.state === "current"
                    ? "info"
                    : "warning"
            const stateLabel =
              stage.state === "completed"
                ? "Completed"
                : stage.state === "returned"
                  ? "Returned"
                  : stage.state === "current"
                    ? "In Progress"
                    : "Upcoming"

            return (
              <li
                key={stage.id}
                className={clsx(
                  "rounded-control border p-3 text-left flex flex-col gap-1.5",
                  stage.state === "current"
                    ? "border-primary/40 bg-info-soft/40"
                    : stage.state === "returned"
                      ? "border-danger/40 bg-danger-soft/40"
                      : stage.state === "completed"
                        ? "border-success/25 bg-success-soft/25"
                        : "border-border bg-canvas/60",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-text">
                      {stage.step}. {stage.label}
                    </p>
                    <p className="text-[0.7rem] text-text-muted">
                      Owner: <span className="font-medium text-text">{stage.owner}</span>
                      {mine && (
                        <span className="ml-1.5 rounded-full bg-accent px-1.5 py-0.5 text-[0.625rem] font-semibold text-on-accent">
                          Your role
                        </span>
                      )}
                    </p>
                  </div>
                  <StatusBadge
                    tone={tone}
                    icon={
                      stage.state === "completed"
                        ? "check"
                        : stage.state === "returned"
                          ? "alert"
                          : "clock"
                    }
                  >
                    {stateLabel}
                  </StatusBadge>
                </div>
                <p className="text-xs text-text-muted leading-relaxed">
                  {stage.note ?? stage.description}
                </p>
                <div className="mt-auto pt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[0.6875rem] text-text-muted">
                  <span>Next → {stage.handoffTo}</span>
                  {(stage.actor || stage.timestamp) && (
                    <span className="tabular-nums">
                      {[stage.actor, formatShortTime(stage.timestamp)]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
