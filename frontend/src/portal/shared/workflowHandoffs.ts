import type { Submission } from "../MySubmissions"
import type { HrEmployee } from "../hr/hrData"
import type { VerificationSubmission } from "../hr/DocumentVerification"
import { payrollTypeConfigs } from "../newSubmission/config"
import type { PayrollDraft } from "../accounting/payrollData"
import {
  COST_CENTER_SIGNATORY_ACCOUNT_ID,
  demoCostCenterAlpha,
  type CostCenterApprovalRequest,
} from "../costCenter/costCenterData"
import type {
  BudgetApprovedPayroll,
  BudgetDocument,
} from "../budget/budgetData"
import type { DvRecord } from "../accounting/dvData"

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
