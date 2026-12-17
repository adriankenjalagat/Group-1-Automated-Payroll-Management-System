import type { Submission } from "../MySubmissions"
import type { HrEmployee } from "../hr/hrData"
import type { VerificationSubmission } from "../hr/DocumentVerification"
import { payrollTypeConfigs } from "../newSubmission/config"
import type { PayrollDraft, PayrollRow } from "../accounting/payrollData"
import {
  COST_CENTER_SIGNATORY_ACCOUNT_ID,
  demoCostCenterAlpha,
  type CostCenterApprovalRequest,
  type CostCenterDecision,
  type CostCenterNotification,
} from "../costCenter/costCenterData"
import type {
  BudgetApprovedPayroll,
  BudgetDocument,
  BudgetNotification,
} from "../budget/budgetData"
import type { DvRecord } from "../accounting/dvData"
import type { AccountantNotification } from "../accountant/accountantData"
import type { ChancellorNotification } from "../chancellor/chancellorData"
import {
  cashierRecordFromDv,
  type CashierAuditEvent,
  type CashierNotification,
  type CashierPayroll,
} from "../cashier/cashierData"
import type { PortalNoticeItem } from "./PortalUi"
import type { BackendPayrollRecord } from "../../api/payroll"

export function submissionToVerification(
  sub: Submission,
  employee: HrEmployee | null,
): VerificationSubmission {
  const rawDate = sub.submittedOn || new Date().toISOString().split("T")[0]
  const submittedAt = rawDate.includes("T")
    ? rawDate
    : `${rawDate}T08:30:00+08:00`

  const matchedConfig = Object.values(payrollTypeConfigs).find(
    (c) =>
      c.id === sub.payrollType ||
      c.name.toLowerCase() === (sub.payrollType ?? "").toLowerCase(),
  )
  const payrollTypeId =
    matchedConfig?.id ??
    employee?.assignments.find((a) => a.status === "Active")?.payrollTypeId ??
    (employee?.classification === "Faculty" ||
    /faculty/i.test(sub.payrollType ?? "")
      ? "permanent-faculty"
      : "permanent-staff")
  const config = payrollTypeConfigs[payrollTypeId]
  const mandatoryDocs = (config?.documents ?? []).filter(
    (doc) => doc.applicability === "mandatory",
  )
  const latestFiles =
    sub.versions && sub.versions.length > 0
      ? sub.versions[sub.versions.length - 1].files
      : []

  const attachments =
    sub.attachments && sub.attachments.length > 0
      ? sub.attachments.map((att, idx) => ({
          requirementId: att.requirementId || `REQ-${idx + 1}`,
          filename: att.originalName || att.filename,
          storedFilename: (att as any).storedFilename || att.filename,
          documentType: att.documentType || "Supporting Document",
          available: att.available !== false,
          previewAvailable: att.previewAvailable !== false,
          uploadedAt: att.uploadedAt || submittedAt,
          uploadedBy: employee?.name ?? "Employee",
          version: sub.versions?.length || 1,
        }))
      : latestFiles.length > 0
        ? latestFiles.map((filename, idx) => {
            const req = mandatoryDocs[idx] ?? config?.documents[idx]
            return {
              requirementId: req?.id ?? `REQ-${idx + 1}`,
              filename,
              documentType: req?.name ?? "Supporting Document",
              available: true,
              previewAvailable: true,
              uploadedAt: submittedAt,
              uploadedBy: employee?.name ?? "Employee",
              version: sub.versions?.length || 1,
            }
          })
        : mandatoryDocs.map((req) => ({
            requirementId: req.id,
            filename: `${req.id}-${(sub.period || "period").replace(/\s+/g, "-").toLowerCase()}.pdf`,
            documentType: req.name,
            available: true,
            previewAvailable: true,
            uploadedAt: submittedAt,
            uploadedBy: employee?.name ?? "Employee",
            version: 1,
          }))

  const apiSupervisorValidation = (sub as any).supervisorValidation
  const apiHrVerification = (sub as any).hrVerification

  return {
    id: sub.id,
    employeeId: sub.employeeId ?? employee?.employeeId ?? "EMP-001",
    payrollTypeId,
    period: sub.period,
    submittedAt,
    status: sub.status || "Submitted",
    circumstances: [],
    attachments,
    supervisorValidation: apiSupervisorValidation ?? {
      supervisor: employee?.supervisor?.trim() || "Alex Rivera",
      status: "Validated",
    },
    ...(apiHrVerification
      ? {
          hrDecision: {
            outcome: sub.status === "Returned" ? ("Returned" as const) : ("Verified" as const),
            reviewedBy: apiHrVerification.verifiedBy || "HR Office",
            reviewedAt: apiHrVerification.verifiedAt || submittedAt,
            remarks: apiHrVerification.remarks,
          },
        }
      : {}),
    attendanceConcern: {
      exists: false,
      logbookEntry: false,
      supervisorVerified: false,
      hrVerificationRequired: false,
    },
    employeeRemarks: sub.remark,
  }
}

export function payrollDraftToCostCenterRequest(
  draft: PayrollDraft,
): CostCenterApprovalRequest {
  const now = draft.updatedAt || new Date().toISOString()
  const totalBasic = draft.rows.reduce((sum, r) => sum + (r.basicPay ?? 0), 0)
  const totalOther = draft.rows.reduce(
    (sum, r) =>
      sum + r.adjustments.reduce((acc, adj) => acc + adj.amount, 0),
    0,
  )
  const totalGross = totalBasic + totalOther
  const totalDeductions = draft.rows.reduce(
    (sum, r) =>
      sum + r.deductions.reduce((acc, ded) => acc + ded.amount, 0),
    0,
  )
  const totalNet = totalGross - totalDeductions
  const primaryOffice = draft.rows[0]?.office || "College of Fisheries and Marine Sciences"

  return {
    id: `CC-REQ-${draft.id}`,
    documentReference: draft.id,
    documentType: "Payroll",
    relatedPayroll: draft.id,
    payrollType: draft.payrollTypeName,
    payrollPeriod: draft.period,
    fund: draft.fund,
    costCenterId: demoCostCenterAlpha.id,
    costCenterName: primaryOffice,
    assignedSignatoryAccountId: COST_CENTER_SIGNATORY_ACCOUNT_ID,
    approvalStage: "Cost Center Payroll Approval",
    routingInstanceId: `ROUTE-${draft.id}-V${draft.computationVersion}`,
    state: "Pending",
    receivedAt: now,
    amount: totalNet,
    basicPay: totalBasic,
    otherEarnings: totalOther,
    grossPay: totalGross,
    deductions: totalDeductions,
    netPay: totalNet,
    employees: draft.rows.map((r) => {
      const basic = r.basicPay ?? 0
      const other = r.adjustments.reduce((acc, a) => acc + a.amount, 0)
      const gross = basic + other
      const ded = r.deductions.reduce((acc, d) => acc + d.amount, 0)
      return {
        employeeId: r.employeeId,
        name: r.employeeName,
        payBasis: r.payBasis,
        basicPay: basic,
        otherEarnings: other,
        grossPay: gross,
        deductions: ded,
        netPay: gross - ded,
        breakdownAvailable: true,
      }
    }),
    supportingDocuments: [
      {
        id: `DOC-${draft.id}-REG`,
        name: "Computed Payroll Register",
        type: "Payroll Register",
        reference: draft.id,
        available: true,
      },
    ],
    requiredCostCenterIds: [demoCostCenterAlpha.id],
    completedCostCenterIds: [],
    currentHoldingOffice: primaryOffice,
    preparedBy: draft.createdBy,
    preparedAt: draft.createdAt,
    previousPayrollApprovalComplete: true,
    decisions: [],
    demo: true,
  }
}

export function costCenterPayrollToBudgetPayroll(
  request: CostCenterApprovalRequest,
): BudgetApprovedPayroll {
  const approvedAt =
    request.decisions[request.decisions.length - 1]?.recordedAt ??
    new Date().toISOString()
  return {
    id: request.relatedPayroll,
    reference: request.documentReference,
    payrollType: request.payrollType,
    payrollPeriod: request.payrollPeriod,
    fund: request.fund,
    gross: request.grossPay ?? request.amount,
    deductions: request.deductions ?? 0,
    net: request.netPay ?? request.amount,
    employees: request.employees.map((emp) => ({
      employeeId: emp.employeeId,
      name: emp.name,
      costCenterId: request.costCenterId,
      costCenterName: request.costCenterName,
      payBasis: emp.payBasis,
      grossPay: emp.grossPay,
      deductions: emp.deductions,
      netPay: emp.netPay,
    })),
    requiredCostCenters: [
      {
        id: request.costCenterId,
        name: request.costCenterName,
        routeConfigured: true,
      },
    ],
    approvalEvents: request.decisions
      .filter((d) => d.action === "Approved")
      .map((d) => ({
        id: d.id,
        costCenterId: d.costCenterId,
        costCenterName: d.costCenterName,
        action: "Approved" as const,
        recordedAt: d.recordedAt,
        actor: d.actorName,
        remarks: d.remarks,
      })),
    currentStage: "Ready for ORAS / BURAS Preparation",
    approvedAt,
    snapshotVersion: "v1",
    superseded: false,
    demo: true,
  }
}

export function budgetDocToDvRecord(
  doc: BudgetDocument,
  payroll?: BudgetApprovedPayroll,
): DvRecord {
  const now = doc.updatedAt || new Date().toISOString()
  const gross = payroll?.gross ?? doc.amount ?? 0
  const deductions = payroll?.deductions ?? 0
  const net = payroll?.net ?? doc.amount ?? 0
  const dvId = `DV-${doc.payrollId.replace(/^(PAY|PR)-/, "")}`

  return {
    id: dvId,
    fixtureLabel: "Standard Payroll Approval",
    payrollId: doc.payrollId,
    payrollTypeId: "general-payroll",
    payrollTypeName: payroll?.payrollType ?? "Approved Payroll",
    period: payroll?.payrollPeriod ?? doc.payrollId,
    fund: doc.fund,
    stage: "Ready for Accounting Review",
    currentHolder: "Accounting Office — Ready for DV Review",
    amount: net,
    preparedBy: "Accounting Office",
    generatedAt: now,
    accountantRouteConfigured: true,
    chancellorRouteConfigured: true,
    activeRoutingInstance: `DV-ROUTE-${dvId}-R1`,
    currentRevision: 1,
    releaseStatus: "Not Released",
    prerequisites: {
      payrollExists: true,
      payrollApprovalsComplete: true,
      budgetDocumentExists: true,
      budgetApprovalsComplete: true,
      readyForDvRecorded: true,
    },
    budgetDocument: {
      type: doc.type,
      reference: doc.reference,
      approved: true,
      completedAt: now,
    },
    payrollSnapshot: {
      includedEmployeeCount: payroll?.employees.length ?? 1,
      costCenters: payroll?.requiredCostCenters.map((c) => c.name) ?? [
        "Assigned Cost Center",
      ],
      basicPay: gross,
      otherEarnings: 0,
      grossPay: gross,
      deductions,
      netPay: net,
      approvalInformation: `Cost Center approved payroll and ${doc.type} ${doc.reference}.`,
    },
    employeePayrollRows: payroll?.employees.map((e) => ({
      employeeId: e.employeeId,
      name: e.name,
      fund: doc.fund,
      grossPay: e.grossPay,
      deductions: e.deductions,
      netPay: e.netPay,
      bankAccountAvailable: true,
    })),
    supportingDocuments: [
      {
        id: `SUP-${dvId}-PAY`,
        group: "Payroll",
        name: "Approved Payroll Register",
        reference: doc.payrollId,
        available: true,
        completedAt: payroll?.approvedAt,
      },
      {
        id: `SUP-${dvId}-BUD`,
        group: "Budget",
        name: `Approved ${doc.type}`,
        reference: doc.reference,
        available: true,
        completedAt: now,
      },
    ],
    journalConfigurationReference: `${dvId}-JEV-CFG`,
    journalEntries: [
      {
        id: `JE-${dvId}-1`,
        description: "Salaries and Wages — Regular",
        accountCode: "5-01-01-010",
        debit: gross,
        credit: 0,
        sourceReference: doc.reference,
      },
      {
        id: `JE-${dvId}-2`,
        description: "Due to Officers and Employees (Net Pay)",
        accountCode: "2-01-01-020",
        debit: 0,
        credit: net,
        sourceReference: doc.payrollId,
      },
      ...(deductions > 0
        ? [
            {
              id: `JE-${dvId}-3`,
              description: "Mandatory Deductions & Withholding Tax",
              accountCode: "2-02-01-010",
              debit: 0,
              credit: deductions,
              sourceReference: doc.payrollId,
            },
          ]
        : []),
    ],
    events: [
      {
        id: `EVT-${dvId}-READY`,
        at: now,
        office: "Budget Office → Accounting Office",
        action: `Ready for DV from approved ${doc.type} ${doc.reference}`,
        remarks:
          "All required Cost Center approvals for budget utilization are complete.",
      },
    ],
  }
}

function round2(value: number): number {
  return Math.round((Number(value) || 0) * 100) / 100
}

export interface HydratedWorkflowBundle {
  payrollDrafts: PayrollDraft[]
  costCenterRequests: CostCenterApprovalRequest[]
  costCenterHistory: CostCenterDecision[]
  costCenterNotifications: CostCenterNotification[]
  budgetPayrolls: BudgetApprovedPayroll[]
  budgetDocuments: BudgetDocument[]
  budgetNotifications: BudgetNotification[]
  dvRecords: DvRecord[]
  accountingNotifications: PortalNoticeItem[]
  accountantNotifications: AccountantNotification[]
  chancellorNotifications: ChancellorNotification[]
  cashierPayrolls: CashierPayroll[]
  cashierAuditEvents: CashierAuditEvent[]
  cashierNotifications: CashierNotification[]
}

export function hydrateStages6To12FromPayrolls(
  data: BackendPayrollRecord[],
  options: {
    username: string
    readNoticeIds: Set<string>
  },
): HydratedWorkflowBundle {
  const { username, readNoticeIds } = options
  const payrollDrafts: PayrollDraft[] = []
  const costCenterRequests: CostCenterApprovalRequest[] = []
  const costCenterHistory: CostCenterDecision[] = []
  const costCenterNotifications: CostCenterNotification[] = []
  const budgetPayrolls: BudgetApprovedPayroll[] = []
  const budgetDocuments: BudgetDocument[] = []
  const budgetNotifications: BudgetNotification[] = []
  const dvRecords: DvRecord[] = []
  const accountingNotifications: PortalNoticeItem[] = []
  const accountantNotifications: AccountantNotification[] = []
  const chancellorNotifications: ChancellorNotification[] = []
  const cashierPayrolls: CashierPayroll[] = []
  const cashierAuditEvents: CashierAuditEvent[] = []
  const cashierNotifications: CashierNotification[] = []

  const seenDecisionIds = new Set<string>()
  const pushCcHistory = (decision?: CostCenterDecision) => {
    if (!decision || !decision.id || seenDecisionIds.has(decision.id)) return
    seenDecisionIds.add(decision.id)
    costCenterHistory.push(decision)
  }

  for (const p of data) {
    const draftMeta = (p as any).breakdown?.draftMeta
    const workflow = (p as any).workflow || (p as any).breakdown?.workflow || {}
    const gross = round2(Number(p.grossPay) || Number(p.basicPay) || 0)
    const deductions = round2(Number(p.deductions) || 0)
    const net = round2(
      Number(p.netPay) || Math.max(0, round2(gross - deductions)),
    )
    const basic = round2(Number(p.basicPay) || gross)
    const resolvedTypeId =
      draftMeta?.payrollTypeId || p.payrollTypeId || "general-payroll"
    const resolvedTypeName =
      draftMeta?.payrollTypeName ||
      p.payrollTypeName ||
      `${p.department || "General"} Payroll`
    const resolvedFund = (draftMeta?.fundSource || p.fundSource || "F01") as
      | "F01"
      | "F05"
      | "F07"

    const fallbackRow: PayrollRow = {
      employeeId: String(p.employeeId || `EMP-${p.id}`),
      employeeName: p.employeeName || `Employee ${p.id}`,
      classification: resolvedTypeId.includes("faculty") ? "Faculty" : "Staff",
      employmentType: "Permanent",
      office: p.department || p.costCenter || "General",
      payrollTypeId: resolvedTypeId,
      payrollTypeName: resolvedTypeName,
      fund: resolvedFund,
      payBasis: "Monthly",
      sourceSubmissionId: `SUB-${p.id}`,
      sourceTransmittalId: `TR-${p.id}`,
      applicableRate: basic,
      verifiedDaysWorked: 22,
      attendanceSummary: "Verified attendance from PostgreSQL records",
      approvedAbsenceSummary: "None",
      basicPay: gross,
      adjustments: [],
      deductions:
        deductions > 0
          ? [
              {
                id: `DED-${p.id}`,
                name: "Standard Deductions",
                basis: "Mandatory Contributions & Tax",
                amount: deductions,
                explanation:
                  "Calculated mandatory statutory deductions and withholding tax.",
              },
            ]
          : [],
      calculationStatus: "Computed",
      computationExplanation: `Gross: ₱${gross.toLocaleString()} - Deductions: ₱${deductions.toLocaleString()} = Net: ₱${net.toLocaleString()}`,
    }

    const fallbackTimestamp = p.updatedAt || p.createdAt || new Date().toISOString()
    const createdByLabel = draftMeta?.createdBy || "Accounting Office"
    const rawRows: PayrollRow[] =
      Array.isArray(draftMeta?.rows) && draftMeta.rows.length > 0
        ? draftMeta.rows
        : [fallbackRow]
    const rows: PayrollRow[] = rawRows.map((row: any) => ({
      ...row,
      adjustments: Array.isArray(row.adjustments)
        ? row.adjustments.map((adj: any, idx: number) => ({
            id: adj?.id || `ADJ-${p.id}-${idx + 1}`,
            type: adj?.type || "Authorized one-time payment",
            amount: round2(Number(adj?.amount) || 0),
            reason: adj?.reason || adj?.name || "Payroll Allowance",
            evidenceFilename: adj?.evidenceFilename || "payroll-adjustment.pdf",
            recordedBy: adj?.recordedBy || createdByLabel,
            recordedAt: adj?.recordedAt || p.createdAt || fallbackTimestamp,
          }))
        : [],
      deductions: Array.isArray(row.deductions) ? row.deductions : [],
    }))

    const ccPayrollState = workflow.costCenterPayroll?.state as
      | "Approved"
      | "Returned"
      | undefined
    const isPayrollApproved =
      ccPayrollState === "Approved" ||
      p.status === "Approved" ||
      p.status === "Disbursed"
    const isPayrollReturned =
      ccPayrollState === "Returned" ||
      p.status === "Rejected" ||
      (p.status as string) === "Returned"

    const draftStage: PayrollDraft["stage"] = isPayrollApproved
      ? "Completed"
      : isPayrollReturned
        ? "Returned"
        : draftMeta?.stage === "For Approval"
          ? "For Approval"
          : p.status === "Draft"
            ? "Draft"
            : "For Approval"

    const draftId = `PAY-DB-${p.id}`
    const normalizedApprovalHistory = Array.isArray(draftMeta?.approvalHistory)
      ? draftMeta.approvalHistory.map((ev: any, idx: number) => ({
          id: ev?.id || `HIST-${p.id}-${idx + 1}`,
          stage: ev?.stage || ev?.action || "Approval Update",
          holder: ev?.holder || ev?.actor || ev?.office || "Approver",
          at: ev?.at || fallbackTimestamp,
          remarks: ev?.remarks,
        }))
      : []
    const draftReturnInfo = isPayrollReturned
      ? {
          office:
            workflow.costCenterPayroll?.costCenterName ||
            p.costCenter ||
            p.department ||
            "Cost Center Signatory",
          remarks:
            workflow.costCenterPayroll?.remarks ||
            "Returned by Cost Center Signatory for correction.",
          at: workflow.costCenterPayroll?.returnedAt || fallbackTimestamp,
        }
      : undefined
    const draft: PayrollDraft = {
      id: draftId,
      payrollTypeId: resolvedTypeId,
      payrollTypeName: resolvedTypeName,
      fund: resolvedFund,
      period: p.period || "November 2026",
      periodStart: draftMeta?.periodStart || "2026-11-01",
      periodEnd: draftMeta?.periodEnd || "2026-11-30",
      rows,
      includedSubmissionIds: Array.isArray(draftMeta?.includedSubmissionIds)
        ? draftMeta.includedSubmissionIds
        : [`SUB-${p.id}`],
      exceptions: [],
      stage: draftStage,
      currentApprovalHolder: isPayrollReturned
        ? "Accounting"
        : draftStage === "For Approval"
          ? (p as any).currentApprovalHolder || "Cost Center Signatory"
          : undefined,
      approvalRouteConfigured: true,
      createdBy: createdByLabel,
      createdAt: p.createdAt || fallbackTimestamp,
      updatedAt: p.updatedAt || fallbackTimestamp,
      locked: draftStage === "Draft" ? false : Boolean(p.locked ?? true),
      computationVersion: Number(p.computationVersion) || 1,
      corrections: [],
      approvalHistory: normalizedApprovalHistory,
      ...(draftReturnInfo ? { returnInfo: draftReturnInfo } : {}),
    }
    payrollDrafts.push(draft)

    // Stage 6: Cost Center Payroll Approval Request + History
    const ccId =
      workflow.costCenterPayroll?.costCenterId || demoCostCenterAlpha.id
    const ccName =
      workflow.costCenterPayroll?.costCenterName ||
      p.costCenter ||
      rows[0]?.office ||
      p.department ||
      "Assigned Cost Center"

    let hydratedCcPayrollReq: CostCenterApprovalRequest | null = null
    if (draftStage !== "Draft") {
      const baseCcReq = payrollDraftToCostCenterRequest(draft)
      baseCcReq.costCenterId = ccId
      baseCcReq.costCenterName = ccName
      baseCcReq.requiredCostCenterIds = [ccId]
      baseCcReq.currentHoldingOffice = ccName
      baseCcReq.grossPay = round2(baseCcReq.grossPay ?? gross)
      baseCcReq.deductions = round2(baseCcReq.deductions ?? deductions)
      baseCcReq.netPay = round2(baseCcReq.grossPay - baseCcReq.deductions)
      baseCcReq.amount = baseCcReq.netPay

      if (isPayrollApproved) {
        const decisions: CostCenterDecision[] = Array.isArray(
          workflow.costCenterPayroll?.decisions,
        )
          ? workflow.costCenterPayroll.decisions
          : workflow.costCenterPayroll?.decision
            ? [workflow.costCenterPayroll.decision]
            : [
                {
                  id: `${baseCcReq.id}-APPROVED-${p.updatedAt || draft.updatedAt}`,
                  requestId: baseCcReq.id,
                  documentReference: draftId,
                  documentType: "Payroll",
                  relatedPayroll: draftId,
                  payrollPeriod: draft.period,
                  fund: resolvedFund,
                  costCenterId: ccId,
                  costCenterName: ccName,
                  actorAccountId:
                    workflow.costCenterPayroll?.actorAccountId ||
                    COST_CENTER_SIGNATORY_ACCOUNT_ID,
                  actorName:
                    workflow.costCenterPayroll?.approvedBy ||
                    "Cost Center Signatory",
                  action: "Approved",
                  recordedAt:
                    workflow.costCenterPayroll?.approvedAt ||
                    p.updatedAt ||
                    draft.updatedAt,
                  remarks: workflow.costCenterPayroll?.remarks,
                  stageAtDecision: "Cost Center Payroll Approval",
                  currentStage:
                    "Approved by Cost Center — Ready for Budget ORAS / BURAS",
                  routingInstanceId: baseCcReq.routingInstanceId,
                },
              ]
        decisions.forEach(pushCcHistory)
        hydratedCcPayrollReq = {
          ...baseCcReq,
          state: "Approved",
          completedCostCenterIds: [ccId],
          approvalStage:
            "Approved by Cost Center — Ready for Budget ORAS / BURAS",
          currentHoldingOffice: "Budget Office",
          decisions,
        }
      } else if (isPayrollReturned) {
        const decisions: CostCenterDecision[] = Array.isArray(
          workflow.costCenterPayroll?.decisions,
        )
          ? workflow.costCenterPayroll.decisions
          : workflow.costCenterPayroll?.decision
            ? [workflow.costCenterPayroll.decision]
            : []
        decisions.forEach(pushCcHistory)
        const returnAt =
          workflow.costCenterPayroll?.returnedAt ||
          p.updatedAt ||
          draft.updatedAt
        const returnRemarks =
          workflow.costCenterPayroll?.remarks || "Returned for correction."
        hydratedCcPayrollReq = {
          ...baseCcReq,
          state: "Returned",
          approvalStage: "Returned to Accounting Section",
          currentHoldingOffice: "Accounting Section",
          decisions,
          returnInfo: {
            destination: "Accounting Section",
            remarks: returnRemarks,
            at: returnAt,
          },
        }
        const noticeId = `CC-RETURN-${baseCcReq.id}`
        accountingNotifications.push({
          id: noticeId,
          title: "Payroll Returned by Cost Center",
          description: `${draftId} was returned by ${ccName}. Remarks: ${returnRemarks}`,
          createdAt: returnAt,
          read: readNoticeIds.has(noticeId),
          category: "Approval Return",
        })
      } else {
        hydratedCcPayrollReq = baseCcReq
        const noticeId = `${baseCcReq.id}-CC-NOTICE`
        costCenterNotifications.push({
          id: noticeId,
          recipientAccountId: baseCcReq.assignedSignatoryAccountId,
          requestId: baseCcReq.id,
          title: "New Payroll for Cost Center Approval",
          description: `${baseCcReq.payrollType} (${baseCcReq.payrollPeriod}) was forwarded by Accounting for your approval.`,
          documentReference: baseCcReq.documentReference,
          documentType: "Payroll",
          costCenterId: ccId,
          costCenterName: ccName,
          createdAt: baseCcReq.receivedAt,
          read: readNoticeIds.has(noticeId),
        })
      }
      costCenterRequests.push(hydratedCcPayrollReq)
    }

    // Stage 7: Budget Office — Approved Payroll & ORAS / BURAS Document
    let hydratedBudgetPayroll: BudgetApprovedPayroll | undefined
    if (isPayrollApproved && hydratedCcPayrollReq) {
      hydratedBudgetPayroll =
        costCenterPayrollToBudgetPayroll(hydratedCcPayrollReq)
      hydratedBudgetPayroll.gross = round2(hydratedBudgetPayroll.gross)
      hydratedBudgetPayroll.deductions = round2(
        hydratedBudgetPayroll.deductions,
      )
      hydratedBudgetPayroll.net = round2(
        hydratedBudgetPayroll.gross - hydratedBudgetPayroll.deductions,
      )
      if (hydratedBudgetPayroll.approvalEvents.length === 0) {
        hydratedBudgetPayroll.approvalEvents = [
          {
            id: `${draftId}-${ccId}-PAYROLL-APPROVED`,
            costCenterId: ccId,
            costCenterName: ccName,
            action: "Approved",
            recordedAt: hydratedBudgetPayroll.approvedAt,
            actor:
              workflow.costCenterPayroll?.approvedBy || "Cost Center Signatory",
          },
        ]
      }
      budgetPayrolls.push(hydratedBudgetPayroll)

      if (!workflow.budgetDoc) {
        const noticeId = `${hydratedCcPayrollReq.id}-BUDGET-READY-NOTICE`
        budgetNotifications.push({
          id: noticeId,
          eventReference: `${hydratedCcPayrollReq.id}-BUDGET-READY`,
          title: "Approved Payroll Ready for ORAS / BURAS",
          description: `${hydratedBudgetPayroll.payrollType} (${hydratedBudgetPayroll.payrollPeriod}) was approved by Cost Center Signatory and is ready for budget preparation.`,
          payrollId: draftId,
          createdAt: hydratedBudgetPayroll.approvedAt,
          read: readNoticeIds.has(noticeId),
          action: "prepare",
        })
      }
    }

    let hydratedBudgetDoc: BudgetDocument | undefined
    if (workflow.budgetDoc && typeof workflow.budgetDoc === "object") {
      const rawDoc = workflow.budgetDoc
      const docType: "ORAS" | "BURAS" =
        rawDoc.type === "BURAS" ? "BURAS" : "ORAS"
      hydratedBudgetDoc = {
        id: rawDoc.id || `BUD-DOC-${p.id}`,
        reference:
          rawDoc.reference ||
          `${docType}-${new Date().getFullYear()}-${String(p.id).padStart(4, "0")}`,
        type: docType,
        payrollId: draftId,
        payrollReference: draftId,
        sourceSnapshotVersion: rawDoc.sourceSnapshotVersion || "v1",
        fund: (rawDoc.fund || resolvedFund) as "F01" | "F05" | "F07",
        amount: round2(Number(rawDoc.amount) || net),
        particulars:
          rawDoc.particulars ||
          `${docType} for ${resolvedTypeName} (${draft.period})`,
        notes: rawDoc.notes || "",
        supportReferences: Array.isArray(rawDoc.supportReferences)
          ? rawDoc.supportReferences
          : [`${draftId}-v1`],
        preparedBy: rawDoc.preparedBy || "Budget Office",
        createdAt: rawDoc.createdAt || p.updatedAt || draft.updatedAt,
        updatedAt: rawDoc.updatedAt || p.updatedAt || draft.updatedAt,
        revision: Number(rawDoc.revision) || 1,
        stage: rawDoc.stage || "Draft",
        currentHolder: rawDoc.currentHolder || "Budget Office",
        requiredCostCenterIds:
          Array.isArray(rawDoc.requiredCostCenterIds) &&
          rawDoc.requiredCostCenterIds.length > 0
            ? rawDoc.requiredCostCenterIds
            : [ccId],
        routingInstanceId: rawDoc.routingInstanceId,
        revisions: Array.isArray(rawDoc.revisions) ? rawDoc.revisions : [],
        events: Array.isArray(rawDoc.events) ? rawDoc.events : [],
        returnInfo: rawDoc.returnInfo,
        demo: true,
      }
      budgetDocuments.push(hydratedBudgetDoc)

      if (hydratedBudgetDoc.stage === "Returned to Budget Office") {
        const eventRef =
          hydratedBudgetDoc.returnInfo?.eventId ||
          `${hydratedBudgetDoc.id}-RETURNED`
        const noticeId = `${eventRef}-BUDGET-NOTICE`
        budgetNotifications.push({
          id: noticeId,
          eventReference: eventRef,
          title: "Budget Document Returned",
          description: `${hydratedBudgetDoc.type} ${hydratedBudgetDoc.reference} was returned to Budget Office with remarks.`,
          payrollId: draftId,
          documentId: hydratedBudgetDoc.id,
          createdAt:
            hydratedBudgetDoc.returnInfo?.recordedAt ||
            hydratedBudgetDoc.updatedAt,
          read: readNoticeIds.has(noticeId),
          action: "return",
        })
      } else if (hydratedBudgetDoc.stage === "Ready for DV") {
        const eventRef = `${hydratedBudgetDoc.id}-READY-FOR-DV-R${hydratedBudgetDoc.revision}`
        const noticeId = `${eventRef}-BUDGET-NOTICE`
        budgetNotifications.push({
          id: noticeId,
          eventReference: eventRef,
          title: "Budget Document Approved",
          description: `All required Cost Centers approved ${hydratedBudgetDoc.type} ${hydratedBudgetDoc.reference}.`,
          payrollId: draftId,
          documentId: hydratedBudgetDoc.id,
          createdAt: hydratedBudgetDoc.updatedAt,
          read: readNoticeIds.has(noticeId),
          action: "tracking",
        })
      }

      // Stage 8: Cost Center ORAS / BURAS Approval Request + History
      if (hydratedBudgetDoc.stage !== "Draft") {
        const routingInstanceId =
          hydratedBudgetDoc.routingInstanceId ||
          `${hydratedBudgetDoc.id}-ROUTE-R${hydratedBudgetDoc.revision}`
        const ccBudgetState: "Pending" | "Approved" | "Returned" =
          hydratedBudgetDoc.stage === "Ready for DV" ||
          workflow.costCenterBudget?.state === "Approved"
            ? "Approved"
            : hydratedBudgetDoc.stage === "Returned to Budget Office" ||
                workflow.costCenterBudget?.state === "Returned"
              ? "Returned"
              : "Pending"

        const budgetDecisions: CostCenterDecision[] = Array.isArray(
          workflow.costCenterBudget?.decisions,
        )
          ? workflow.costCenterBudget.decisions
          : workflow.costCenterBudget?.decision
            ? [workflow.costCenterBudget.decision]
            : []
        budgetDecisions.forEach(pushCcHistory)

        const ccBudgetReqId = `${routingInstanceId}-${ccId}`
        const ccBudgetReq: CostCenterApprovalRequest = {
          id: ccBudgetReqId,
          documentReference: hydratedBudgetDoc.reference,
          documentType: hydratedBudgetDoc.type,
          relatedPayroll: draftId,
          payrollType: resolvedTypeName,
          payrollPeriod: draft.period,
          fund: hydratedBudgetDoc.fund,
          costCenterId: ccId,
          costCenterName: ccName,
          assignedSignatoryAccountId: COST_CENTER_SIGNATORY_ACCOUNT_ID,
          approvalStage:
            ccBudgetState === "Approved"
              ? "Ready for DV — Accounting Section"
              : ccBudgetState === "Returned"
                ? "Returned to Budget Office"
                : `Pending Cost Center ${hydratedBudgetDoc.type} Approval`,
          routingInstanceId,
          state: ccBudgetState,
          receivedAt: hydratedBudgetDoc.updatedAt,
          amount: hydratedBudgetDoc.amount,
          basicPay: null,
          otherEarnings: null,
          grossPay: hydratedBudgetPayroll?.gross ?? gross,
          deductions: hydratedBudgetPayroll?.deductions ?? deductions,
          netPay: hydratedBudgetPayroll?.net ?? net,
          employees: (hydratedBudgetPayroll?.employees ?? []).map((emp) => ({
            employeeId: emp.employeeId,
            name: emp.name,
            payBasis: emp.payBasis,
            basicPay: null,
            otherEarnings: null,
            grossPay: emp.grossPay,
            deductions: emp.deductions,
            netPay: emp.netPay,
            breakdownAvailable: false,
          })),
          supportingDocuments: hydratedBudgetDoc.supportReferences.map(
            (ref, idx) => ({
              id: `${hydratedBudgetDoc!.id}-SUPPORT-${idx + 1}`,
              name:
                idx === 0
                  ? "Approved Payroll Snapshot"
                  : "Supporting Reference",
              type: "Recorded reference",
              reference: ref,
              available: true,
            }),
          ),
          requiredCostCenterIds: [ccId],
          completedCostCenterIds: ccBudgetState === "Approved" ? [ccId] : [],
          currentHoldingOffice:
            ccBudgetState === "Approved"
              ? "Accounting Section"
              : ccBudgetState === "Returned"
                ? "Budget Office"
                : ccName,
          preparedBy: hydratedBudgetDoc.preparedBy,
          preparedAt: hydratedBudgetDoc.createdAt,
          previousPayrollApprovalComplete: true,
          decisions: budgetDecisions,
          returnInfo:
            ccBudgetState === "Returned" && hydratedBudgetDoc.returnInfo
              ? {
                  destination: "Budget Office",
                  remarks: hydratedBudgetDoc.returnInfo.remarks,
                  at: hydratedBudgetDoc.returnInfo.recordedAt,
                }
              : undefined,
          demo: true,
        }
        costCenterRequests.push(ccBudgetReq)

        if (ccBudgetState === "Pending") {
          const noticeId = `${ccBudgetReqId}-NOTICE`
          costCenterNotifications.push({
            id: noticeId,
            recipientAccountId: COST_CENTER_SIGNATORY_ACCOUNT_ID,
            requestId: ccBudgetReqId,
            title: `New ${hydratedBudgetDoc.type} Approval Request`,
            description: `${hydratedBudgetDoc.type} ${hydratedBudgetDoc.reference} is awaiting ${ccName} review.`,
            documentReference: hydratedBudgetDoc.reference,
            documentType: hydratedBudgetDoc.type,
            costCenterId: ccId,
            costCenterName: ccName,
            createdAt: hydratedBudgetDoc.updatedAt,
            read: readNoticeIds.has(noticeId),
          })
        }
      }
    }

    // Stages 9, 10, 11: Disbursement Voucher (Accounting -> Accountant -> Chancellor)
    const rawDv =
      workflow.dv && typeof workflow.dv === "object" ? workflow.dv : null
    if (rawDv || hydratedBudgetDoc?.stage === "Ready for DV") {
      const effectiveBudgetDoc: BudgetDocument = hydratedBudgetDoc || {
        id: `BUD-DOC-${p.id}`,
        reference: `${resolvedFund === "F01" ? "ORAS" : "BURAS"}-${new Date().getFullYear()}-${String(p.id).padStart(4, "0")}`,
        type: resolvedFund === "F01" ? "ORAS" : "BURAS",
        payrollId: draftId,
        payrollReference: draftId,
        sourceSnapshotVersion: "v1",
        fund: resolvedFund,
        amount: net,
        particulars: `Payroll obligation for ${resolvedTypeName} (${draft.period})`,
        notes: "",
        supportReferences: [`${draftId}-v1`],
        preparedBy: "Budget Office",
        createdAt: draft.updatedAt,
        updatedAt: draft.updatedAt,
        revision: 1,
        stage: "Ready for DV",
        currentHolder: "Accounting Section",
        requiredCostCenterIds: [ccId],
        revisions: [],
        events: [],
        demo: true,
      }

      const baseDv = budgetDocToDvRecord(
        effectiveBudgetDoc,
        hydratedBudgetPayroll,
      )
      const dvGross = round2(baseDv.payrollSnapshot.grossPay)
      const dvDed = round2(baseDv.payrollSnapshot.deductions)
      const dvNet = round2(dvGross - dvDed)
      const isReleased =
        p.status === "Disbursed" ||
        workflow.stage === "RELEASED" ||
        rawDv?.releaseStatus === "Released"

      const dv: DvRecord = {
        ...baseDv,
        id: rawDv?.id || baseDv.id,
        payrollTypeId: resolvedTypeId,
        payrollTypeName: resolvedTypeName,
        period: draft.period,
        fund: resolvedFund,
        stage: rawDv?.stage || baseDv.stage,
        currentHolder: isReleased
          ? "Cashier Office — Released"
          : rawDv?.currentHolder || baseDv.currentHolder,
        amount: dvNet,
        preparedBy: rawDv?.preparedBy || baseDv.preparedBy,
        generatedAt: rawDv?.generatedAt || baseDv.generatedAt,
        checkedBy: rawDv?.checkedBy,
        checkedAt: rawDv?.checkedAt,
        forwardedAt: rawDv?.forwardedAt,
        accountantRouteConfigured: true,
        chancellorRouteConfigured: true,
        activeRoutingInstance:
          rawDv?.activeRoutingInstance || baseDv.activeRoutingInstance,
        currentRevision: Number(rawDv?.currentRevision) || 1,
        receivedByChancellorAt: rawDv?.receivedByChancellorAt,
        accountantDecisions: Array.isArray(rawDv?.accountantDecisions)
          ? rawDv.accountantDecisions
          : [],
        chancellorDecisions: Array.isArray(rawDv?.chancellorDecisions)
          ? rawDv.chancellorDecisions
          : [],
        downstreamBundle: rawDv?.downstreamBundle,
        releaseStatus: isReleased ? "Released" : "Not Released",
        returnInfo: rawDv?.returnInfo,
        payrollSnapshot: {
          ...baseDv.payrollSnapshot,
          basicPay: dvGross,
          otherEarnings: 0,
          grossPay: dvGross,
          deductions: dvDed,
          netPay: dvNet,
        },
        employeePayrollRows: (baseDv.employeePayrollRows ?? []).map((row) => ({
          ...row,
          grossPay: round2(row.grossPay),
          deductions: round2(row.deductions),
          netPay: round2(round2(row.grossPay) - round2(row.deductions)),
          bankAccountAvailable: true,
        })),
        journalEntries: [
          {
            id: `JE-${rawDv?.id || baseDv.id}-1`,
            description: "Salaries and Wages — Regular",
            accountCode: "5-01-01-010",
            debit: dvGross,
            credit: 0,
            sourceReference: effectiveBudgetDoc.reference,
          },
          {
            id: `JE-${rawDv?.id || baseDv.id}-2`,
            description: "Due to Officers and Employees (Net Pay)",
            accountCode: "2-01-01-020",
            debit: 0,
            credit: dvNet,
            sourceReference: draftId,
          },
          ...(dvDed > 0
            ? [
                {
                  id: `JE-${rawDv?.id || baseDv.id}-3`,
                  description: "Mandatory Deductions & Withholding Tax",
                  accountCode: "2-02-01-010",
                  debit: 0,
                  credit: dvDed,
                  sourceReference: draftId,
                },
              ]
            : []),
        ],
        events:
          Array.isArray(rawDv?.events) && rawDv.events.length > 0
            ? rawDv.events
            : baseDv.events,
      }
      dvRecords.push(dv)

      if (dv.stage === "Ready for Accounting Review") {
        const noticeId = `DV-READY-${dv.id}`
        accountingNotifications.push({
          id: noticeId,
          title: "Budget Approved — Ready for DV",
          description: `${dv.budgetDocument.type} ${dv.budgetDocument.reference ?? ""} for ${dv.payrollId} is approved. Disbursement Voucher ${dv.id} is ready for Accounting review.`,
          createdAt: dv.generatedAt || draft.updatedAt,
          read: readNoticeIds.has(noticeId),
          category: "Disbursement Voucher",
        })
      } else if (dv.stage === "Returned to Accounting") {
        const noticeId = `DV-RETURN-${dv.id}-${dv.returnInfo?.at || dv.generatedAt}`
        accountingNotifications.push({
          id: noticeId,
          title: "DV Returned to Accounting",
          description: `${dv.id} was returned by ${dv.returnInfo?.office || "Reviewer"}.${dv.returnInfo?.remarks ? ` Remarks: ${dv.returnInfo.remarks}` : ""}`,
          createdAt: dv.returnInfo?.at || draft.updatedAt,
          read: readNoticeIds.has(noticeId),
          category: "DV Return",
        })
      } else if (dv.stage === "Awaiting Accountant Review" && dv.forwardedAt) {
        const noticeId = `${dv.id}-ACCOUNTANT-NOTICE-${dv.forwardedAt}`
        accountantNotifications.push({
          id: noticeId,
          recipientUsername: username,
          relatedDvId: dv.id,
          relatedPayrollId: dv.payrollId,
          title: dv.returnInfo ? "DV Resubmitted" : "New DV for Review",
          description: dv.returnInfo
            ? `Disbursement Voucher ${dv.id} was rechecked and forwarded by Accounting for Accountant review.`
            : `Checked Disbursement Voucher ${dv.id} (${dv.period}) was forwarded by Accounting for Accountant certification.`,
          createdAt: dv.forwardedAt,
          read: readNoticeIds.has(noticeId),
          eventReference: `${dv.id}-${dv.forwardedAt}-FORWARDED`,
        })
      } else if (dv.stage === "Awaiting Chancellor Review") {
        const approval = dv.accountantDecisions
          ?.filter((d) => d.action === "Approved")
          .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))[0]
        const noticeId = `${approval?.id || dv.id}-CHANCELLOR-NOTICE`
        chancellorNotifications.push({
          id: noticeId,
          eventReference: approval?.id || `${dv.id}-CHANCELLOR`,
          dvId: dv.id,
          payrollId: dv.payrollId,
          title: "DV Awaiting Chancellor Approval",
          description: `DV ${dv.id} (${dv.period}) completed Accountant certification and is awaiting your final approval.`,
          createdAt:
            approval?.recordedAt || dv.receivedByChancellorAt || draft.updatedAt,
          read: readNoticeIds.has(noticeId),
          action: "review",
        })
      }

      // Stage 12: Cashier Release Bundle & Released History
      if (dv.downstreamBundle) {
        const cashierRecord = cashierRecordFromDv(dv)
        if (cashierRecord) {
          const releaseMeta = workflow.cashierRelease
          if (isReleased || releaseMeta) {
            const releasedAt =
              releaseMeta?.releasedAt ||
              releaseMeta?.releaseEvent?.releasedAt ||
              p.updatedAt ||
              draft.updatedAt
            const releaseEvt = releaseMeta?.releaseEvent || {
              id: `${cashierRecord.id}-RELEASE-${releasedAt}`,
              payrollId: cashierRecord.id,
              cashierUserId: releaseMeta?.cashierUserId || "cashier",
              cashierName: releaseMeta?.releasedBy || "Cashier Office",
              releasedAt,
              previousStatus: "Approved / Awaiting Cashier Release",
              nextStatus: "Released" as const,
              documentBundleId: cashierRecord.bundleId,
              acknowledgments: {
                documentsReviewed: true as const,
                signaturesHandledExternally: true as const,
                landBankHandledExternally: true as const,
                finalConfirmation: true as const,
              },
            }
            cashierRecord.processingState = "Released"
            cashierRecord.currentStage = "Released — Documents Locked"
            cashierRecord.currentHolder = "Cashier Office — Released"
            cashierRecord.releaseEvent = releaseEvt
            cashierRecord.documents = cashierRecord.documents.map((doc) => ({
              ...doc,
              lockedAt: releasedAt,
            }))
            if (releaseMeta?.auditEvent) {
              cashierAuditEvents.push(releaseMeta.auditEvent)
            }
            const noticeId = `${releaseEvt.id}-NOTICE`
            cashierNotifications.push({
              id: noticeId,
              eventReference: releaseEvt.id,
              payrollId: cashierRecord.id,
              dvId: cashierRecord.dvId,
              title: "Payroll Release Recorded",
              description: `${cashierRecord.id} was marked Released and employee payslips were published.`,
              createdAt: releasedAt,
              read: readNoticeIds.has(noticeId),
              action: "history",
            })
          } else {
            const noticeId = `${cashierRecord.bundleId}-CASHIER-NOTICE`
            cashierNotifications.push({
              id: noticeId,
              eventReference: cashierRecord.bundleId,
              payrollId: cashierRecord.id,
              dvId: cashierRecord.dvId,
              title:
                cashierRecord.processingState === "Ready for Release"
                  ? "Payroll Documents Ready"
                  : "Payroll Requires Follow-up",
              description:
                cashierRecord.processingState === "Ready for Release"
                  ? `Chancellor-approved payroll ${cashierRecord.id} is ready for Cashier review and release.`
                  : `Chancellor-approved payroll ${cashierRecord.id} has a downstream issue requiring follow-up.`,
              createdAt: cashierRecord.chancellorApprovedAt,
              read: readNoticeIds.has(noticeId),
              action:
                cashierRecord.processingState === "Ready for Release"
                  ? "payroll"
                  : "issues",
            })
          }
          cashierPayrolls.push(cashierRecord)
        }
      }
    }
  }

  return {
    payrollDrafts,
    costCenterRequests,
    costCenterHistory,
    costCenterNotifications,
    budgetPayrolls,
    budgetDocuments,
    budgetNotifications,
    dvRecords,
    accountingNotifications,
    accountantNotifications,
    chancellorNotifications,
    cashierPayrolls,
    cashierAuditEvents,
    cashierNotifications,
  }
}
