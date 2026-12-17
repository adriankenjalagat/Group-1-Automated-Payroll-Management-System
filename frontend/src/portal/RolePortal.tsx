import clsx from "clsx"
import { useEffect, useRef, useState, type ReactNode } from "react"
import {
  employeesApi,
  submissionsApi,
  payslipsApi,
  attendanceApi,
  payrollApi,
  disbursementApi,
  approvalsApi,
} from "../api"
import type { SubmissionAttachmentPayload } from "../api/submissions"
import {
  payrollRequirementsApi,
  type DocumentRequirementItem,
} from "../api/payrollRequirements"
import logo from "../assets/logo.png"
import { Icon } from "../MsuPayroll"
import { type MockUser } from "../auth/mockData"
import { Avatar, SelectField, usePopover } from "../admin/ui"
import { MyAccount, profileFor } from "../account/MyAccount"
import { PlannedModule } from "./PlannedModule"
import {
  PortalAccountMenu,
  PortalHeaderBell,
  PortalNotificationsPage,
  PortalPageHeader,
  ThemeToggle,
  useTheme,
  type PortalNoticeItem,
} from "./shared/PortalUi"
import {
  budgetDocToDvRecord,
  costCenterPayrollToBudgetPayroll,
  hydrateStages6To12FromPayrolls,
  payrollDraftToCostCenterRequest,
  submissionToVerification,
} from "./shared/workflowHandoffs"
import { EmployeeDashboard } from "./EmployeeDashboard"
import {
  MySubmissions,
  initialSubmissions,
  type Submission,
} from "./MySubmissions"
import { SubmissionStatus } from "./SubmissionStatus"
import { MyPayslips, payslipRecords, type PayslipRecord } from "./MyPayslips"
import {
  EmployeeNotifications,
  HeaderNotificationBell,
  initialEmployeeNotifications,
} from "./EmployeeNotifications"
import {
  SupervisorDashboardComplete,
  SupervisorHeaderBell,
  SupervisorHistory,
  SupervisorMyAccount,
  SupervisorNotifications,
  SupervisorPending,
  SupervisorVerification,
  type SupervisorHistoryTab,
  type SupervisorQueueTab,
  type SupervisorReviewSection,
} from "./supervisor/SupervisorPortal"
import {
  initialSupervisorDemoSubmissions,
  initialSupervisorNotifications,
  type SupervisorNotification,
} from "./supervisor/supervisorData"
import {
  CostCenterDashboard,
  CostCenterHeaderBell,
  CostCenterHistory,
  CostCenterMyAccount,
  CostCenterNotifications,
  CostCenterPending,
  CostCenterReview,
  type CostCenterHistoryTab,
  type CostCenterPendingTab,
} from "./costCenter/CostCenterPortal"
import {
  initialCostCenterHistory,
  initialCostCenterNotifications,
  initialCostCenterRequests,
  type CostCenterApprovalRequest,
  type CostCenterDecision,
  type CostCenterNotification,
} from "./costCenter/costCenterData"
import {
  BudgetApprovedPayrolls,
  BudgetApprovalTracking,
  BudgetDashboard,
  BudgetDocumentHistory,
  BudgetHeaderBell,
  BudgetNotifications,
  BudgetPreparation,
  type BudgetApprovedTab,
  type BudgetHistoryTab,
  type BudgetTrackingTab,
} from "./budget/BudgetOfficePortal"
import {
  initialBudgetDocuments,
  initialBudgetNotifications,
  initialBudgetPayrolls,
  type BudgetApprovedPayroll,
  type BudgetDocument,
  type BudgetNotification,
} from "./budget/budgetData"
import { EmployeeRecords } from "./hr/EmployeeRecords"
import { PayrollManagement } from "./accounting/PayrollManagement"
import { PayrollComputation } from "./accounting/PayrollComputation"
import { ApprovalTracking } from "./accounting/ApprovalTracking"
import { DisbursementVouchers } from "./accounting/DisbursementVouchers"
import { initialDvRecords, type DvRecord } from "./accounting/dvData"
import {
  initialChancellorDvRecords,
  initialChancellorNotifications,
  type ChancellorNotification,
} from "./chancellor/chancellorData"
import {
  ChancellorDashboard,
  ChancellorDecisionHistory,
  ChancellorDvReview,
  ChancellorHeaderBell,
  ChancellorNotifications,
  type ChancellorHistoryTab,
} from "./chancellor/ChancellorPortal"
import { CashierHeaderBell, CashierPortal } from "./cashier/CashierPortal"
import {
  cashierRecordFromDv,
  initialCashierAuditEvents,
  initialCashierNotifications,
  initialCashierPayslips,
  initialCashierPayrolls,
  releaseCashierPayroll,
  type CashierAuditEvent,
  type CashierNotification,
  type CashierPayroll,
} from "./cashier/cashierData"
import { Reports } from "./accounting/Reports"
import { AccountingDashboard } from "./accounting/AccountingDashboard"
import { HistoricalImport } from "./accounting/HistoricalImport"
import {
  initialHistoricalBatches,
  initialHistoricalRecords,
  type HistoricalImportBatch,
  type HistoricalPayrollRecord,
} from "./accounting/historicalData"
import {
  AccountantDashboard,
  AccountantDecisionHistory,
  AccountantDvReview,
  AccountantHeaderBell,
  AccountantMyAccount,
  AccountantNotifications,
  type AccountantHistoryTab,
  type AccountantReviewTab,
} from "./accountant/AccountantPortal"
import {
  initialAccountantNotifications,
  type AccountantNotification,
} from "./accountant/accountantData"
import {
  initialPayrollDrafts,
  type PayrollDraft,
  type PayrollRow,
} from "./accounting/payrollData"
import { HrDashboard } from "./hr/HrDashboard"
import { HrMyAccount } from "./hr/HrMyAccount"
import {
  employeeForUsername,
  initialHrEmployees,
  type HrEmployee,
} from "./hr/hrData"
import { DEMO_TODAY } from "./newSubmission/config"
import { toEmployeeRecord } from "./newSubmission/employeeAdapter"
import {
  DocumentVerification,
  initialVerificationSubmissions,
  type VerificationSubmission,
} from "./hr/DocumentVerification"
import { AttendanceLeave } from "./hr/AttendanceLeave"
import {
  initialAttendanceState,
  type AttendanceModuleState,
} from "./hr/attendanceData"
import {
  Transmittals,
  initialTransmittals,
  type TransmittalRecord,
} from "./hr/Transmittals"
import { portalName, roleNav, type PortalRole } from "./roles"

function readNoticeStorageKey(username: string) {
  return `msu_read_notices_${username || "default"}`
}

function getReadNoticeIds(username: string): Set<string> {
  if (typeof window === "undefined") return new Set()
  try {
    const raw = localStorage.getItem(readNoticeStorageKey(username))
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set()
  } catch {
    return new Set()
  }
}

function persistReadNoticeIds(username: string, ids: string[]) {
  if (typeof window === "undefined" || ids.length === 0) return
  try {
    const existing = getReadNoticeIds(username)
    for (const id of ids) existing.add(id)
    localStorage.setItem(
      readNoticeStorageKey(username),
      JSON.stringify(Array.from(existing)),
    )
  } catch {
    // ignore storage quota errors
  }
}

export function RolePortal({
  user,
  initialRole,
  onSignOut,
  headerLeftOfBell,
}: {
  user: MockUser
  initialRole: PortalRole
  onSignOut: () => void
  headerLeftOfBell?: ReactNode
}) {
  const [dark, setDark] = useTheme()
  const [role, setRole] = useState<PortalRole>(initialRole)
  const [pageId, setPageId] = useState("dashboard")

  useEffect(() => {
    setRole(initialRole)
    setPageId("dashboard")
  }, [initialRole, user.username])
  const [menu, setMenu] = useState(() => window.innerWidth >= 1024)
  const [employeeNotifications, setEmployeeNotifications] = useState(
    initialEmployeeNotifications,
  )
  const [employeeSubmissions, setEmployeeSubmissions] =
    useState<Submission[]>(initialSubmissions)
  const [statusSubmissionId, setStatusSubmissionId] = useState<string | null>(
    null,
  )
  const [detailSubmissionId, setDetailSubmissionId] = useState<string | null>(
    null,
  )
  const [resubmitRequestId, setResubmitRequestId] = useState<string | null>(
    null,
  )
  const [openNewSubmission, setOpenNewSubmission] = useState(false)
  // Tab an HR page should open on when reached from the HR Dashboard or another HR page.
  const [hrTab, setHrTab] = useState<string | undefined>(undefined)
  // Clicking the HR page you are already on returns it to its list view.
  const [hrNavKey, setHrNavKey] = useState(0)
  const [hrEmployees, setHrEmployees] =
    useState<HrEmployee[]>(initialHrEmployees)
  const [verificationSubmissions, setVerificationSubmissions] =
    useState<VerificationSubmission[]>(initialVerificationSubmissions)
  const [attendanceState, setAttendanceState] = useState<AttendanceModuleState>(
    initialAttendanceState,
  )
  const [transmittalRecords, setTransmittalRecords] =
    useState<TransmittalRecord[]>(initialTransmittals)
  const [payrollDrafts, setPayrollDrafts] = useState<PayrollDraft[]>([])
  const [dvRecords, setDvRecords] = useState<DvRecord[]>([])
  const [historicalImportBatches, setHistoricalImportBatches] = useState<
    HistoricalImportBatch[]
  >([])
  const [historicalPayrollRecords, setHistoricalPayrollRecords] = useState<
    HistoricalPayrollRecord[]
  >([])
  const [accountantNotifications, setAccountantNotifications] = useState<
    AccountantNotification[]
  >([])
  const [supervisorNotifications, setSupervisorNotifications] = useState<
    SupervisorNotification[]
  >([])
  const [supervisorSubmissions, setSupervisorSubmissions] = useState<
    VerificationSubmission[]
  >([])
  const [supervisorQueueTab, setSupervisorQueueTab] =
    useState<SupervisorQueueTab>("awaiting")
  const [supervisorSubmissionId, setSupervisorSubmissionId] =
    useState<string | null>(null)
  const [supervisorReviewSection, setSupervisorReviewSection] =
    useState<SupervisorReviewSection | undefined>(undefined)
  const [supervisorHistoryContext, setSupervisorHistoryContext] = useState<{
    tab?: SupervisorHistoryTab
    decisionId?: string
  }>({})
  const [costCenterRequests, setCostCenterRequests] = useState<
    CostCenterApprovalRequest[]
  >([])
  const [costCenterHistory, setCostCenterHistory] = useState<
    CostCenterDecision[]
  >([])
  const [costCenterNotifications, setCostCenterNotifications] = useState<
    CostCenterNotification[]
  >([])
  const [costCenterSelectedId, setCostCenterSelectedId] =
    useState<string | null>(null)
  const [costCenterPendingTab, setCostCenterPendingTab] =
    useState<CostCenterPendingTab>("all")
  const [costCenterHistoryContext, setCostCenterHistoryContext] = useState<{
    tab: CostCenterHistoryTab
    decisionId?: string
  }>({ tab: "all" })
  const [budgetPayrolls, setBudgetPayrolls] = useState<BudgetApprovedPayroll[]>(
    [],
  )
  const [budgetDocuments, setBudgetDocuments] = useState<BudgetDocument[]>([])
  const [hrNotifications, setHrNotifications] = useState<PortalNoticeItem[]>([])
  const [accountingNotifications, setAccountingNotifications] = useState<
    PortalNoticeItem[]
  >([])
  const [budgetNotifications, setBudgetNotifications] = useState<
    BudgetNotification[]
  >([])
  const [budgetApprovedTab, setBudgetApprovedTab] =
    useState<BudgetApprovedTab>("awaiting")
  const [budgetSelectedPayrollId, setBudgetSelectedPayrollId] =
    useState<string | null>(null)
  const [budgetSelectedDocumentId, setBudgetSelectedDocumentId] =
    useState<string | null>(null)
  const [budgetPreparationKey, setBudgetPreparationKey] = useState(0)
  const [budgetTrackingContext, setBudgetTrackingContext] = useState<{
    tab: BudgetTrackingTab
    documentId?: string
  }>({ tab: "all" })
  const [budgetHistoryContext, setBudgetHistoryContext] = useState<{
    tab: BudgetHistoryTab
    documentId?: string
  }>({ tab: "all" })
  const [accountingDraftId, setAccountingDraftId] = useState<string | null>(
    null,
  )
  const [accountingManagementScreen, setAccountingManagementScreen] =
    useState<"create" | "detail" | "review" | undefined>(undefined)
  const [accountingApprovalContext, setAccountingApprovalContext] = useState<{
    recordId?: string
    view?: "progress" | "return"
  }>({})
  const [accountingDvContext, setAccountingDvContext] = useState<{
    recordId?: string
    view?: "review" | "progress" | "return"
  }>({})
  const [accountingReport, setAccountingReport] =
    useState<"register" | "deductions" | "employee" | "processing" | undefined>(
      undefined,
    )
  const [accountingImportContext, setAccountingImportContext] = useState<{
    tab?: "import" | "history" | "records"
    batchId?: string
  }>({})
  const [accountantReviewContext, setAccountantReviewContext] = useState<{
    tab?: AccountantReviewTab
    dvId?: string
  }>({})
  const [accountantHistoryContext, setAccountantHistoryContext] = useState<{
    tab?: AccountantHistoryTab
    decisionId?: string
  }>({})
  const [chancellorNotifications, setChancellorNotifications] = useState<
    ChancellorNotification[]
  >([])
  const [chancellorSelectedDvId, setChancellorSelectedDvId] =
    useState<string | null>(null)
  const [chancellorHistoryContext, setChancellorHistoryContext] = useState<{
    tab?: ChancellorHistoryTab
    decisionId?: string
  }>({})
  const [cashierPayrolls, setCashierPayrolls] = useState<CashierPayroll[]>([])
  const [cashierAuditEvents, setCashierAuditEvents] = useState<
    CashierAuditEvent[]
  >([])
  const [cashierNotifications, setCashierNotifications] = useState<
    CashierNotification[]
  >([])
  const [cashierSelectedPayrollId, setCashierSelectedPayrollId] =
    useState<string | null>(null)
  const [publishedPayslips, setPublishedPayslips] = useState<PayslipRecord[]>([])
  const [payrollRequirements, setPayrollRequirements] = useState<
    DocumentRequirementItem[]
  >([])
  const knownCashierHandoffs = useRef(new Set<string>())
  const first = useRef(true)

  useEffect(() => {
    payrollRequirementsApi
      .getAll()
      .then((data) => {
        if (data) setPayrollRequirements(data)
      })
      .catch((err) =>
        console.warn("Could not load payroll requirements from API:", err),
      )

    Promise.allSettled([employeesApi.getAll(), submissionsApi.getAll()]).then(
      ([empResult, subResult]) => {
        const loadedEmployees =
          empResult.status === "fulfilled" && empResult.value?.length
            ? empResult.value
            : []
        if (loadedEmployees.length) {
          setHrEmployees(loadedEmployees)
        } else if (empResult.status === "rejected") {
          console.warn("Could not load employees from API:", empResult.reason)
        }

        if (subResult.status === "fulfilled" && subResult.value) {
          setEmployeeSubmissions(subResult.value)
          const verificationRows = subResult.value.map((sub) =>
            submissionToVerification(
              sub,
              loadedEmployees.find((e) => e.employeeId === sub.employeeId) ??
                null,
            ),
          )
          setVerificationSubmissions(verificationRows)
          setSupervisorSubmissions(verificationRows)

          // Rehydrate issued TransmittalRecords from PostgreSQL-persisted 'Transmitted' submissions
          const transmittedRows = verificationRows.filter((ver) => ver.status === "Transmitted")
          if (transmittedRows.length > 0) {
            const groupedTransmittals = new Map<string, TransmittalRecord>()
            for (const ver of transmittedRows) {
              const rawSub = subResult.value.find((s) => s.id === ver.id) as any
              const emp = loadedEmployees.find((e) => e.employeeId === ver.employeeId)
              const tMeta = rawSub?.transmittal
              const trId = tMeta?.id || `TR-${ver.id}`
              const empName = emp?.name || rawSub?.employeeName || ver.employeeId
              const fund = tMeta?.fund || emp?.fundSource || "F01"
              const pName =
                tMeta?.payrollTypeName ||
                rawSub?.payrollType ||
                ver.payrollTypeId
              const snapshot = {
                employeeId: ver.employeeId,
                employeeName: empName,
                submissionId: ver.id,
                payrollTypeId: tMeta?.payrollTypeId || ver.payrollTypeId,
                payrollTypeName: pName,
                payrollPeriod: tMeta?.payrollPeriod || ver.period,
                fund,
                statusAtIssuance: "Verified" as const,
                submittedAt: ver.submittedAt,
                supervisorValidatedAt: ver.supervisorValidation.validatedAt,
                hrVerifiedAt: ver.hrDecision?.reviewedAt,
                attachments: ver.attachments.map((a) => ({
                  requirementId: a.requirementId,
                  filename: a.filename,
                  storedFilename: a.storedFilename,
                  available: a.available,
                  previewAvailable: a.previewAvailable,
                })),
              }
              const existingTr = groupedTransmittals.get(trId)
              if (existingTr) {
                existingTr.included.push(snapshot)
              } else {
                groupedTransmittals.set(trId, {
                  id: trId,
                  issuedAt: tMeta?.issuedAt || ver.hrDecision?.reviewedAt || ver.submittedAt,
                  issuedBy: tMeta?.issuedBy || ver.hrDecision?.reviewedBy || "HR Office",
                  receivingOffice: "Accounting Section",
                  payrollTypeId: tMeta?.payrollTypeId || ver.payrollTypeId,
                  payrollTypeName: pName,
                  payrollPeriod: tMeta?.payrollPeriod || ver.period,
                  fund,
                  included: [snapshot],
                })
              }
            }
            setTransmittalRecords(Array.from(groupedTransmittals.values()))
          }

          const readSet = getReadNoticeIds(user.username)
          const pendingSupNotices: SupervisorNotification[] = verificationRows
            .filter((ver) =>
              ["Submitted", "Incomplete", "Late"].includes(ver.status),
            )
            .map((ver) => {
              const rawSub = subResult.value.find((s) => s.id === ver.id)
              const emp = loadedEmployees.find(
                (e) => e.employeeId === ver.employeeId,
              )
              const empName =
                emp?.name ||
                (rawSub as any)?.employeeName ||
                ver.employeeId
              const id = `${ver.id}-SUP-NEW`
              return {
                id,
                recipientAccountId: "SUP-QUEUE",
                recipientUsername: user.username,
                submissionId: ver.id,
                employeeId: ver.employeeId,
                title:
                  ver.status === "Returned"
                    ? "Resubmitted Payroll Documents"
                    : "New Employee Submission",
                description: `${empName} submitted ${rawSub?.payrollType || ver.payrollTypeId} (${ver.period}) for Supervisor validation.`,
                createdAt: ver.submittedAt,
                read: readSet.has(id),
                eventReference: `${ver.id}-${ver.status}`,
              }
            })

          const pendingHrNotices: PortalNoticeItem[] = verificationRows
            .filter((ver) => ver.status === "Validated")
            .map((ver) => {
              const emp = loadedEmployees.find(
                (e) => e.employeeId === ver.employeeId,
              )
              const empName = emp?.name || ver.employeeId
              const id = `${ver.id}-HR-VALIDATED`
              return {
                id,
                title: "Supervisor Validated Submission",
                description: `${empName}'s submission ${ver.id} (${ver.period}) was validated by Immediate Supervisor and is ready for HR verification.`,
                createdAt:
                  ver.supervisorValidation?.validatedAt || ver.submittedAt,
                read: readSet.has(id),
              }
            })

          const empNotices = subResult.value
            .filter(
              (sub) =>
                !user.employeeId ||
                sub.employeeId ===
                  loadedEmployees.find((e) => e.id === user.employeeId)
                    ?.employeeId ||
                sub.employeeId === user.accountId ||
                (sub as any).submittedByUserId === user.id,
            )
            .map((sub) => {
              const id = `${sub.id}-EMP-${sub.status}`
              const tone =
                sub.status === "Returned" || sub.status === "Incomplete"
                  ? ("warning" as const)
                  : sub.status === "Verified" ||
                      sub.status === "Validated" ||
                      sub.status === "Transmitted"
                    ? ("success" as const)
                    : ("info" as const)
              return {
                id,
                title: `Submission ${sub.id}: ${sub.status}`,
                message:
                  sub.status === "Returned"
                    ? `${sub.payrollType} (${sub.period}) was returned for correction.${sub.remark ? ` Remarks: ${sub.remark}` : ""}`
                    : `${sub.payrollType} (${sub.period}) is currently marked ${sub.status}.`,
                date: sub.submittedOn,
                time: "Recorded",
                read: readSet.has(id),
                icon:
                  sub.status === "Returned"
                    ? ("alert" as const)
                    : ("clipboard" as const),
                tone,
                destination: "status" as const,
                submissionId: sub.id,
                actionLabel: "View Details" as const,
              }
            })

          if (pendingSupNotices.length > 0) {
            setSupervisorNotifications((prev) => {
              const existingIds = new Set(prev.map((n) => n.id))
              return [
                ...pendingSupNotices.filter((n) => !existingIds.has(n.id)),
                ...prev,
              ]
            })
          }
          if (pendingHrNotices.length > 0) {
            setHrNotifications((prev) => {
              const existingIds = new Set(prev.map((n) => n.id))
              return [
                ...pendingHrNotices.filter((n) => !existingIds.has(n.id)),
                ...prev,
              ]
            })
          }
          if (empNotices.length > 0) {
            setEmployeeNotifications((prev) => {
              const existingIds = new Set(prev.map((n) => n.id))
              return [
                ...empNotices.filter((n) => !existingIds.has(n.id)),
                ...prev,
              ]
            })
          }
        } else if (subResult.status === "rejected") {
          console.warn("Could not load submissions from API:", subResult.reason)
        }
      },
    )

    payslipsApi
      .getAll()
      .then((data) => {
        if (data && data.length) {
          setPublishedPayslips(data)
          const readSet = getReadNoticeIds(user.username)
          const payslipNotices = data
            .filter((ps) => ps.releaseStatus === "Released")
            .map((ps) => {
              const id = `${ps.id}-EMP-PAYSLIP`
              return {
                id,
                title: "Payroll Released — Payslip Available",
                message: `Payroll for ${ps.period} (${ps.payrollType}) has been released by the Cashier Office. Your official payslip is now available in My Payslips.`,
                date: ps.releaseDate || new Date().toISOString().slice(0, 10),
                time: "Released",
                read: readSet.has(id),
                icon: "mail" as const,
                tone: "success" as const,
                destination: "payslips" as const,
                actionLabel: "View Payslip" as const,
              }
            })
          if (payslipNotices.length > 0) {
            setEmployeeNotifications((prev) => {
              const existingIds = new Set(prev.map((n) => n.id))
              return [
                ...payslipNotices.filter((n) => !existingIds.has(n.id)),
                ...prev,
              ]
            })
          }
        }
      })
      .catch((err) => console.warn("Could not load payslips from API:", err))

    attendanceApi
      .getState()
      .then((data) => {
        if (data && data.attendanceRecords) setAttendanceState(data)
      })
      .catch((err) => console.warn("Could not load attendance from API:", err))

    const payrollAllowedRoles = [
      "Accounting",
      "Accountant",
      "Budget Office",
      "Office of the Chancellor",
      "Cost Center Signatory",
      "Cashier",
      "HR Office",
      "System Administrator",
    ]
    const disbursementAllowedRoles = [
      "Cashier",
      "Accounting",
      "Accountant",
      "Budget Office",
      "Office of the Chancellor",
      "System Administrator",
    ]
    const canReadPayrolls =
      user.roles.some((r) => payrollAllowedRoles.includes(r)) ||
      payrollAllowedRoles.includes(role)
    const canReadDisbursements =
      user.roles.some((r) => disbursementAllowedRoles.includes(r)) ||
      disbursementAllowedRoles.includes(role)

    if (canReadPayrolls) {
      payrollApi
        .getAll()
        .then((data) => {
          if (data && data.length) {
            const readSet = getReadNoticeIds(user.username)
            const hydrated = hydrateStages6To12FromPayrolls(data, {
              username: user.username,
              readNoticeIds: readSet,
            })

            setPayrollDrafts((prev) => [
              ...hydrated.payrollDrafts,
              ...prev.filter((d) => !d.id.startsWith("PAY-DB-")),
            ])

            setCostCenterRequests((prev) => {
              const liveIds = new Set(
                hydrated.costCenterRequests.map((r) => r.id),
              )
              return [
                ...hydrated.costCenterRequests,
                ...prev.filter(
                  (r) =>
                    !liveIds.has(r.id) && !r.relatedPayroll.startsWith("PAY-DB-"),
                ),
              ]
            })

            setCostCenterHistory((prev) => {
              const liveIds = new Set(
                hydrated.costCenterHistory.map((h) => h.id),
              )
              return [
                ...hydrated.costCenterHistory,
                ...prev.filter((h) => !liveIds.has(h.id)),
              ]
            })

            if (hydrated.costCenterNotifications.length > 0) {
              setCostCenterNotifications((prev) => {
                const existingIds = new Set(prev.map((n) => n.id))
                return [
                  ...hydrated.costCenterNotifications.filter(
                    (n) => !existingIds.has(n.id),
                  ),
                  ...prev,
                ]
              })
            }

            setBudgetPayrolls((prev) => {
              const liveIds = new Set(hydrated.budgetPayrolls.map((p) => p.id))
              return [
                ...hydrated.budgetPayrolls,
                ...prev.filter(
                  (p) => !liveIds.has(p.id) && !p.id.startsWith("PAY-DB-"),
                ),
              ]
            })

            setBudgetDocuments((prev) => {
              const liveIds = new Set(hydrated.budgetDocuments.map((d) => d.id))
              return [
                ...hydrated.budgetDocuments,
                ...prev.filter(
                  (d) =>
                    !liveIds.has(d.id) && !d.payrollId.startsWith("PAY-DB-"),
                ),
              ]
            })

            if (hydrated.budgetNotifications.length > 0) {
              setBudgetNotifications((prev) => {
                const existingIds = new Set(prev.map((n) => n.id))
                return [
                  ...hydrated.budgetNotifications.filter(
                    (n) => !existingIds.has(n.id),
                  ),
                  ...prev,
                ]
              })
            }

            setDvRecords((prev) => {
              const liveIds = new Set(hydrated.dvRecords.map((dv) => dv.id))
              return [
                ...hydrated.dvRecords,
                ...prev.filter(
                  (dv) =>
                    !liveIds.has(dv.id) && !dv.payrollId.startsWith("PAY-DB-"),
                ),
              ]
            })

            if (hydrated.accountingNotifications.length > 0) {
              setAccountingNotifications((prev) => {
                const existingIds = new Set(prev.map((n) => n.id))
                return [
                  ...hydrated.accountingNotifications.filter(
                    (n) => !existingIds.has(n.id),
                  ),
                  ...prev,
                ]
              })
            }

            if (hydrated.accountantNotifications.length > 0) {
              setAccountantNotifications((prev) => {
                const existingIds = new Set(prev.map((n) => n.id))
                return [
                  ...hydrated.accountantNotifications.filter(
                    (n) => !existingIds.has(n.id),
                  ),
                  ...prev,
                ]
              })
            }

            if (hydrated.chancellorNotifications.length > 0) {
              setChancellorNotifications((prev) => {
                const existingIds = new Set(prev.map((n) => n.id))
                return [
                  ...hydrated.chancellorNotifications.filter(
                    (n) => !existingIds.has(n.id),
                  ),
                  ...prev,
                ]
              })
            }

            if (hydrated.cashierPayrolls.length > 0) {
              for (const cp of hydrated.cashierPayrolls) {
                if (cp.bundleId) knownCashierHandoffs.current.add(cp.bundleId)
              }
              setCashierPayrolls((prev) => {
                const liveIds = new Set(
                  hydrated.cashierPayrolls.map((c) => c.id),
                )
                return [
                  ...hydrated.cashierPayrolls,
                  ...prev.filter(
                    (c) => !liveIds.has(c.id) && !c.id.startsWith("PAY-DB-"),
                  ),
                ]
              })
            }

            if (hydrated.cashierAuditEvents.length > 0) {
              setCashierAuditEvents((prev) => {
                const existingIds = new Set(prev.map((a) => a.id))
                return [
                  ...hydrated.cashierAuditEvents.filter(
                    (a) => !existingIds.has(a.id),
                  ),
                  ...prev,
                ]
              })
            }

            if (hydrated.cashierNotifications.length > 0) {
              setCashierNotifications((prev) => {
                const existingIds = new Set(prev.map((n) => n.id))
                return [
                  ...hydrated.cashierNotifications.filter(
                    (n) => !existingIds.has(n.id),
                  ),
                  ...prev,
                ]
              })
            }
          }
        })
        .catch((err) => console.warn("Could not load payrolls from API:", err))
    }

    if (canReadDisbursements) {
      disbursementApi
        .getAll()
        .then((records) => {
          if (records && records.length) {
            const releasedPayrollIds = new Set(
              records
                .filter((r) => r.status === "Released")
                .map((r) => String(r.payrollId)),
            )
            setDvRecords((prev) =>
              prev.map((dv) => {
                const pId = dv.payrollId.replace(/^(PR|PAY-DB|PAY)-/, "")
                if (releasedPayrollIds.has(pId)) {
                  return { ...dv, releaseStatus: "Released" }
                }
                return dv
              }),
            )
          }
        })
        .catch((err) => console.warn("Could not load disbursements from API:", err))
    }
  }, [role, user.roles, user.username])

  // The signed-in employee is the HR record linked to this account, or a user account with assigned payroll types.
  const linkedHrEmployee =
    employeeForUsername(user.username, hrEmployees, user.employeeId) ?? null
  const assignedUserPayrollType = user.payrollTypeIds?.[0]
  const currentHrEmployee: HrEmployee | null = linkedHrEmployee
    ? assignedUserPayrollType &&
      linkedHrEmployee.assignments.every(
        (a) => a.payrollTypeId !== assignedUserPayrollType,
      )
      ? {
          ...linkedHrEmployee,
          assignments: [
            {
              id: `USR-ASG-${user.accountId ?? user.username}`,
              payrollTypeId: assignedUserPayrollType,
              effectiveDate: DEMO_TODAY,
              status: "Active",
              verificationNote: "Assigned from user account configuration.",
              fundSource: linkedHrEmployee.fundSource,
            },
            ...linkedHrEmployee.assignments.map((a) => ({
              ...a,
              status: "Previous" as const,
            })),
          ],
        }
      : linkedHrEmployee
    : user.roles.includes("Employee") && assignedUserPayrollType
      ? {
          employeeId: user.accountId ?? `USR-${user.id ?? user.username}`,
          name: user.name,
          classification: assignedUserPayrollType.includes("faculty")
            ? "Faculty"
            : "Staff",
          employmentType: assignedUserPayrollType.includes("job-order")
            ? "Job Order"
            : assignedUserPayrollType.includes("contractual")
              ? "Contractual"
              : assignedUserPayrollType.includes("temporary")
                ? "Temporary"
                : assignedUserPayrollType.includes("lecturer")
                  ? "Lecturer"
                  : "Permanent",
          position: "Employee",
          office: user.office || "University Office",
          supervisor: "Alex Rivera",
          employmentStatus: "Active",
          appointmentStart: DEMO_TODAY,
          appointmentEnd: "",
          fundSource: "F01",
          payBasis: "Monthly",
          applicableRate: "0",
          assignments: [
            {
              id: `USR-ASG-${user.accountId ?? user.username}`,
              payrollTypeId: assignedUserPayrollType,
              effectiveDate: DEMO_TODAY,
              status: "Active",
              verificationNote: "Assigned from user account configuration.",
            },
          ],
          history: [],
          username: user.username,
        }
      : null
  const mySubmissions = currentHrEmployee
    ? employeeSubmissions.filter(
        (item) =>
          item.employeeId === currentHrEmployee.employeeId ||
          (user.accountId ? item.employeeId === user.accountId : false),
      )
    : []
  // Notifications for the signed-in employee or active workflow role.
  const myNotifications =
    currentHrEmployee || user.roles.includes("Employee")
      ? employeeNotifications
      : []
  const mySupervisorNotifications = supervisorNotifications.filter(
    (item) =>
      item.recipientAccountId === "SUP-QUEUE" ||
      (Boolean(user.accountId) && item.recipientAccountId === user.accountId),
  )

  const handleSupervisorSubmissionChanged = (
    submission: VerificationSubmission,
  ) => {
    submissionsApi
      .update(submission.id, submission)
      .catch((err) =>
        console.warn("Failed to update submission on backend:", err),
      )

    const now = new Date().toISOString()

    // Sync Supervisor Validate/Return into HR Document Verification queue
    if (submission.status === "Validated") {
      setVerificationSubmissions((items) => {
        const exists = items.some((item) => item.id === submission.id)
        return exists
          ? items.map((item) => (item.id === submission.id ? submission : item))
          : [submission, ...items]
      })
      setHrNotifications((items) => {
        const noticeId = `${submission.id}-HR-VALIDATED-${now}`
        if (items.some((n) => n.id.startsWith(`${submission.id}-HR-VALIDATED`)))
          return items
        return [
          {
            id: noticeId,
            title: "Supervisor Validated Submission",
            description: `Submission ${submission.id} (${submission.period}) was validated by the Immediate Supervisor and is ready for HR verification.`,
            createdAt: now,
            read: false,
            category: "HR Verification",
            actionLabel: "Verify Document",
            onAction: () => goHr("verification", "verify"),
          },
          ...items,
        ]
      })
    }

    // Sync status back to Employee submissions & notifications
    const latestDecision =
      submission.supervisorDecisions?.[submission.supervisorDecisions.length - 1]
    setEmployeeSubmissions((items) =>
      items.map((item) =>
        item.id === submission.id
          ? {
              ...item,
              status:
                submission.status === "Returned"
                  ? "Returned"
                  : submission.status === "Validated"
                    ? "Validated"
                    : item.status,
              returnInfo:
                submission.status === "Returned"
                  ? {
                      by: latestDecision?.supervisor ?? "Immediate Supervisor",
                      at: latestDecision?.recordedAt ?? now,
                      remarks:
                        latestDecision?.remarks ??
                        item.returnInfo?.remarks ??
                        "Returned for correction.",
                    }
                  : item.returnInfo,
            }
          : item,
      ),
    )
    if (submission.status === "Validated" || submission.status === "Returned") {
      setEmployeeNotifications((items) => {
        const id = `${submission.id}-EMP-SUP-${submission.status}`
        if (items.some((n) => n.id === id)) return items
        return [
          {
            id,
            title:
              submission.status === "Validated"
                ? "Submission Validated by Supervisor"
                : "Submission Returned by Supervisor",
            message:
              submission.status === "Validated"
                ? `Your submission ${submission.id} was validated and forwarded to the HR Office for verification.`
                : `Your submission ${submission.id} was returned for correction.${latestDecision?.remarks ? ` Remarks: ${latestDecision.remarks}` : ""}`,
            date: now.slice(0, 10),
            time: new Date(now).toLocaleTimeString("en-PH", {
              hour: "numeric",
              minute: "2-digit",
            }),
            read: false,
            icon: submission.status === "Validated" ? "check" : "alert",
            tone: submission.status === "Validated" ? "success" : "danger",
            destination: "status",
            submissionId: submission.id,
            actionLabel: "View Details",
          },
          ...items,
        ]
      })
    }
  }

  const handleHrSubmissionChanged = (submission: VerificationSubmission) => {
    const decision = submission.hrDecision
    const now = decision?.reviewedAt || new Date().toISOString()

    submissionsApi
      .update(submission.id, {
        status: submission.status,
        remark: decision?.remarks,
        ...(submission.status === "Returned" && decision
          ? {
              returnInfo: {
                by: decision.reviewedBy || user.name || "HR Office",
                at: now,
                remarks: decision.remarks || "Returned for correction.",
                affected: decision.affectedRequirement,
              },
            }
          : {}),
        ...(submission.status === "Verified" && decision
          ? {
              hrVerification: {
                verifiedBy: decision.reviewedBy || user.name || "HR Office",
                verifiedAt: now,
                remarks: decision.remarks,
              },
            }
          : {}),
      })
      .catch((err) =>
        console.warn("Failed to persist HR decision to backend:", err),
      )

    setSupervisorSubmissions((items) =>
      items.map((item) => (item.id === submission.id ? submission : item)),
    )
    setEmployeeSubmissions((items) =>
      items.map((item) =>
        item.id === submission.id
          ? {
              ...item,
              status: submission.status,
              remark: decision?.remarks ?? item.remark,
              returnInfo:
                submission.status === "Returned" && decision
                  ? {
                      by: decision.reviewedBy || "HR Office",
                      at: now,
                      remarks: decision.remarks || "Returned for correction.",
                      affected: decision.affectedRequirement,
                    }
                  : item.returnInfo,
            }
          : item,
      ),
    )
  }

  const handleIssueTransmittal = (
    record: TransmittalRecord,
    submissionIds: string[],
  ) => {
    for (const subId of submissionIds) {
      submissionsApi
        .update(subId, {
          status: "Transmitted",
          transmittal: {
            id: record.id,
            issuedAt: record.issuedAt,
            issuedBy: record.issuedBy,
            receivingOffice: record.receivingOffice,
            payrollTypeId: record.payrollTypeId,
            payrollTypeName: record.payrollTypeName,
            payrollPeriod: record.payrollPeriod,
            fund: record.fund,
          },
        })
        .catch((err) =>
          console.warn(`Failed to persist transmittal status for ${subId}:`, err),
        )
    }

    const idSet = new Set(submissionIds)
    setSupervisorSubmissions((items) =>
      items.map((item) =>
        idSet.has(item.id) ? { ...item, status: "Transmitted" } : item,
      ),
    )
    setEmployeeSubmissions((items) =>
      items.map((item) =>
        idSet.has(item.id) ? { ...item, status: "Transmitted" } : item,
      ),
    )
    setAccountingNotifications((items) => [
      {
        id: `${record.id}-ACCT-TR`,
        title: "New HR Transmittal Received",
        description: `HR Office issued ${record.id} (${record.payrollTypeName} · ${record.payrollPeriod}) with ${record.included.length} verified submission${record.included.length === 1 ? "" : "s"}.`,
        createdAt: record.issuedAt,
        read: false,
        category: "Payroll Preparation",
        actionLabel: "Prepare Payroll",
        onAction: () => openPayrollManagement(undefined, "create"),
      },
      ...items,
    ])
  }


  const items = roleNav[role]
  const onAccount = pageId === "account"
  const current = items.find((i) => i.id === pageId) ?? items[0]

  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    document.getElementById("page-title")?.focus()
  }, [role, pageId])

  useEffect(() => {
    if (!menu) return
    const key = (e: KeyboardEvent) =>
      e.key === "Escape" && window.innerWidth < 1024 && setMenu(false)
    document.addEventListener("keydown", key)
    return () => document.removeEventListener("keydown", key)
  }, [menu])

  useEffect(() => {
    const forwarded = dvRecords.filter(
      (record) =>
        record.stage === "Awaiting Accountant Review" &&
        record.currentHolder === "Accountant" &&
        record.forwardedAt,
    )
    if (!forwarded.length) return
    setAccountantNotifications((items) => {
      const additions = forwarded.flatMap((record) => {
        const forwardedAt = record.forwardedAt
        if (!forwardedAt) return []
        const event = [...record.events]
          .reverse()
          .find((item) => item.action.toLowerCase().includes("forward"))
        const eventReference =
          event?.id ?? `${record.id}-${forwardedAt}-FORWARDED`
        if (items.some((item) => item.eventReference === eventReference))
          return []
        return [
          {
            id: `${record.id}-ACCOUNTANT-NOTICE-${forwardedAt}`,
            recipientUsername: user.username || "accountant.demo",
            relatedDvId: record.id,
            relatedPayrollId: record.payrollId,
            title: record.returnInfo ? "DV Resubmitted" : "New DV for Review",
            description: record.returnInfo
              ? "A previously returned Disbursement Voucher was checked and forwarded again for Accountant review."
              : "A checked Disbursement Voucher was forwarded by Accounting for Accountant review.",
            createdAt: forwardedAt,
            read: false,
            eventReference,
          },
        ]
      })
      return additions.length ? [...items, ...additions] : items
    })
  }, [dvRecords])

  useEffect(() => {
    setChancellorNotifications((items) => {
      const additions = dvRecords.flatMap((record) => {
        if (
          record.stage !== "Awaiting Chancellor Review" ||
          record.currentHolder !== "Office of the Chancellor"
        )
          return []
        const approval = record.accountantDecisions
          ?.filter(
            (decision) =>
              decision.action === "Approved" &&
              decision.routingInstanceId === record.activeRoutingInstance,
          )
          .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))[0]
        if (
          !approval ||
          items.some((item) => item.eventReference === approval.id)
        )
          return []
        return [
          {
            id: `${approval.id}-CHANCELLOR-NOTICE`,
            eventReference: approval.id,
            dvId: record.id,
            payrollId: record.payrollId,
            title: "DV Awaiting Chancellor Approval",
            description: `DV ${record.id} completed Accountant approval and is awaiting your decision.`,
            createdAt: approval.recordedAt,
            read: false,
            action: "review" as const,
          },
        ]
      })
      return additions.length ? [...items, ...additions] : items
    })
  }, [dvRecords])

  useEffect(() => {
    const additions = dvRecords.flatMap((record) => {
      const bundleId = record.downstreamBundle?.id
      if (!bundleId || knownCashierHandoffs.current.has(bundleId)) return []
      const cashierRecord = cashierRecordFromDv(record)
      if (!cashierRecord) return []
      knownCashierHandoffs.current.add(bundleId)
      return [cashierRecord]
    })
    if (!additions.length) return
    setCashierPayrolls((items) => [
      ...items,
      ...additions.filter(
        (addition) =>
          !items.some(
            (item) => item.id === addition.id || item.dvId === addition.dvId,
          ),
      ),
    ])
    setCashierNotifications((items) => [
      ...additions
        .filter(
          (record) =>
            !items.some((item) => item.eventReference === record.bundleId),
        )
        .map((record) => ({
          id: `${record.bundleId}-CASHIER-NOTICE`,
          eventReference: record.bundleId,
          payrollId: record.id,
          dvId: record.dvId,
          title:
            record.processingState === "Ready for Release"
              ? "Payroll Documents Ready"
              : "Payroll Requires Follow-up",
          description:
            record.processingState === "Ready for Release"
              ? `Chancellor-approved payroll ${record.id} is ready for Cashier review.`
              : `Chancellor-approved payroll ${record.id} has a downstream issue requiring follow-up.`,
          createdAt: record.chancellorApprovedAt,
          read: false,
          action:
            record.processingState === "Ready for Release"
              ? "payroll" as const
              : "issues" as const,
        })),
      ...items,
    ])
  }, [dvRecords])

  useEffect(() => {
    setSupervisorNotifications((items) => {
      const additions = supervisorSubmissions.flatMap((submission) => {
        const employee = hrEmployees.find(
          (record) =>
            record.employeeId === submission.employeeId &&
            record.supervisor === user.name,
        )
        if (!employee) return []
        const notices: SupervisorNotification[] = []
        if (submission.resubmittedAt) {
          notices.push({
            id: `${submission.id}-SUP-NOTICE-RESUBMITTED`,
            recipientAccountId: user.accountId ?? user.username,
            recipientUsername: user.username,
            submissionId: submission.id,
            employeeId: submission.employeeId,
            title: "Submission Resubmitted",
            description: `${employee.name} resubmitted a previously returned payroll-document submission.`,
            createdAt: submission.resubmittedAt,
            read: false,
            eventReference: `${submission.id}-${submission.resubmittedAt}-RESUBMITTED`,
          })
        }
        if (submission.hrDecision) {
          notices.push({
            id: `${submission.id}-SUP-NOTICE-HR-${submission.hrDecision.reviewedAt}`,
            recipientAccountId: user.accountId ?? user.username,
            recipientUsername: user.username,
            submissionId: submission.id,
            employeeId: submission.employeeId,
            title: `Later HR Status: ${submission.hrDecision.outcome}`,
            description: `HR recorded a later ${submission.hrDecision.outcome.toLowerCase()} action for a submission you reviewed.`,
            createdAt: submission.hrDecision.reviewedAt,
            read: false,
            eventReference: `${submission.id}-${submission.hrDecision.reviewedAt}-${submission.hrDecision.outcome}`,
          })
        }
        return notices.filter(
          (notice) =>
            !items.some(
              (item) => item.eventReference === notice.eventReference,
            ),
        )
      })
      return additions.length ? [...items, ...additions] : items
    })
  }, [supervisorSubmissions, user.accountId, user.name, user.username])

  useEffect(() => {
    const transitions: {
      documentId: string
      eventReference: string
      title: string
      description: string
      action: BudgetNotification["action"]
    }[] = []
    setBudgetDocuments((documents) => {
      let changed = false
      const next = documents.map((document) => {
        if (!document.routingInstanceId || document.stage === "Draft")
          return document
        const requests = costCenterRequests.filter(
          (request) =>
            request.documentReference === document.reference &&
            request.routingInstanceId === document.routingInstanceId,
        )
        if (!requests.length) return document
        const returned = requests.find(
          (request) => request.state === "Returned",
        )
        if (returned && document.stage !== "Returned to Budget Office") {
          changed = true
          const decision = costCenterHistory
            .filter(
              (item) =>
                item.requestId === returned.id && item.action === "Returned",
            )
            .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))[0]
          const recordedAt =
            decision?.recordedAt ??
            returned.returnInfo?.at ??
            new Date().toISOString()
          const remarks =
            decision?.remarks ??
            returned.returnInfo?.remarks ??
            "No return remarks were recorded."
          const eventId = decision?.id ?? `${returned.id}-RETURNED`
          transitions.push({
            documentId: document.id,
            eventReference: eventId,
            title: "Budget Document Returned",
            description: `${document.type} ${document.reference} was returned to Budget Office with remarks.`,
            action: "return",
          })
          return {
            ...document,
            stage: "Returned to Budget Office" as const,
            currentHolder: "Budget Office",
            updatedAt: recordedAt,
            returnInfo: {
              eventId,
              costCenterId: returned.costCenterId,
              costCenterName: returned.costCenterName,
              actor: decision?.actorName ?? "Authorized Cost Center role",
              recordedAt,
              remarks,
            },
            events: document.events.some((event) => event.id === eventId)
              ? document.events
              : [
                  ...document.events,
                  {
                    id: eventId,
                    action: "Budget document returned",
                    actor: decision?.actorName ?? "Authorized Cost Center role",
                    office: returned.costCenterName,
                    recordedAt,
                    remarks,
                    revision: document.revision,
                  },
                ],
          }
        }
        const approvedIds = new Set(
          requests
            .filter((request) => request.state === "Approved")
            .map((request) => request.costCenterId),
        )
        const allApproved = document.requiredCostCenterIds.every((id) =>
          approvedIds.has(id),
        )
        if (allApproved && document.stage !== "Ready for DV") {
          changed = true
          const recordedAt = new Date().toISOString()
          const eventId = `${document.id}-READY-FOR-DV-R${document.revision}`
          transitions.push({
            documentId: document.id,
            eventReference: eventId,
            title: "Budget Document Approved",
            description: `All required Cost Centers approved ${document.type} ${document.reference}.`,
            action: "tracking",
          })
          return {
            ...document,
            stage: "Ready for DV" as const,
            currentHolder: "Accounting Section — Ready for DV",
            updatedAt: recordedAt,
            events: [
              ...document.events,
              {
                id: eventId,
                action: "Budget document fully approved",
                actor: "Required Cost Center Signatories",
                office: "Cost Center approval route",
                recordedAt,
                remarks:
                  "All required current-revision approval requests are recorded as approved.",
                revision: document.revision,
              },
            ],
          }
        }
        if (
          document.stage === "Awaiting Cost Center Approval" &&
          !returned &&
          !allApproved
        ) {
          const holders = requests
            .filter((request) => request.state === "Pending")
            .map((request) => request.costCenterName)
          const holder = holders.join(", ") || document.currentHolder
          if (holder !== document.currentHolder) {
            changed = true
            return { ...document, currentHolder: holder }
          }
        }
        return document
      })
      return changed ? next : documents
    })
    if (transitions.length)
      setBudgetNotifications((items) => [
        ...items,
        ...transitions
          .filter(
            (transition) =>
              !items.some(
                (item) => item.eventReference === transition.eventReference,
              ),
          )
          .map((transition) => ({
            id: `${transition.eventReference}-BUDGET-NOTICE`,
            eventReference: transition.eventReference,
            title: transition.title,
            description: transition.description,
            documentId: transition.documentId,
            createdAt: new Date().toISOString(),
            read: false,
            action: transition.action,
          })),
      ])
  }, [costCenterHistory, costCenterRequests])

  useEffect(() => {
    setBudgetNotifications((items) => {
      const additions: BudgetNotification[] = []
      budgetDocuments.forEach((document) => {
        if (
          document.stage === "Returned to Budget Office" &&
          document.returnInfo
        ) {
          const eventReference = document.returnInfo.eventId
          if (!items.some((item) => item.eventReference === eventReference))
            additions.push({
              id: `${eventReference}-BUDGET-NOTICE`,
              eventReference,
              title: "Budget Document Returned",
              description: `${document.type} ${document.reference} was returned to Budget Office with remarks.`,
              payrollId: document.payrollId,
              documentId: document.id,
              createdAt: document.returnInfo.recordedAt,
              read: false,
              action: "return",
            })
        }
        if (document.stage === "Ready for DV") {
          const event = document.events.find(
            (item) => item.action === "Budget document fully approved",
          )
          if (event && !items.some((item) => item.eventReference === event.id))
            additions.push({
              id: `${event.id}-BUDGET-NOTICE`,
              eventReference: event.id,
              title: "Budget Document Approved",
              description: `All required Cost Centers approved ${document.type} ${document.reference}.`,
              payrollId: document.payrollId,
              documentId: document.id,
              createdAt: event.recordedAt,
              read: false,
              action: "tracking",
            })
        }
      })
      return additions.length ? [...items, ...additions] : items
    })
  }, [budgetDocuments])

  // Sync HR Verification & Transmittal updates back to Employee & Supervisor queues
  useEffect(() => {
    setEmployeeSubmissions((items) => {
      let changed = false
      const next = items.map((item) => {
        const verified = verificationSubmissions.find((v) => v.id === item.id)
        if (!verified) return item
        const mappedStatus =
          verified.status === "Transmitted" ||
          verified.status === "Verified" ||
          verified.status === "Returned" ||
          verified.status === "Validated"
            ? verified.status
            : item.status
        if (mappedStatus === item.status) return item
        changed = true
        return {
          ...item,
          status: mappedStatus,
          returnInfo:
            verified.status === "Returned"
              ? {
                  by: verified.hrDecision?.reviewedBy ?? "HR Office",
                  at:
                    verified.hrDecision?.reviewedAt ?? new Date().toISOString(),
                  remarks:
                    verified.hrDecision?.remarks ??
                    item.returnInfo?.remarks ??
                    "Returned by HR Office.",
                }
              : item.returnInfo,
        }
      })
      return changed ? next : items
    })
  }, [verificationSubmissions])

  // Notify Accounting when HR transmits new verified records
  useEffect(() => {
    if (!transmittalRecords.length) return
    setAccountingNotifications((items) => {
      const additions = transmittalRecords
        .filter(
          (tr) => !items.some((n) => n.id === `TR-NOTICE-${tr.id}`),
        )
        .map((tr) => ({
          id: `TR-NOTICE-${tr.id}`,
          title: "New HR Transmittal Received",
          description: `Transmittal ${tr.id} (${tr.payrollPeriod}) with ${tr.included.length} verified employee record(s) is ready for Payroll Management.`,
          createdAt: tr.issuedAt,
          read: false,
          category: "HR Transmittal",
          actionLabel: "Open Payroll Management",
          onAction: () => openPayrollManagement(),
        }))
      return additions.length ? [...additions, ...items] : items
    })
  }, [transmittalRecords])

  // Handoff 5: Accounting Payroll ("For Approval") -> Cost Center Signatory
  useEffect(() => {
    const forApproval = payrollDrafts.filter((d) => d.stage === "For Approval")
    if (!forApproval.length) return
    const created: CostCenterApprovalRequest[] = []
    setCostCenterRequests((items) => {
      const additions = forApproval
        .filter(
          (draft) =>
            !items.some(
              (req) =>
                req.documentType === "Payroll" &&
                req.relatedPayroll === draft.id &&
                req.routingInstanceId ===
                  `ROUTE-${draft.id}-V${draft.computationVersion}`,
            ),
        )
        .map((draft) => {
          const req = payrollDraftToCostCenterRequest(draft)
          created.push(req)
          return req
        })
      return additions.length ? [...additions, ...items] : items
    })
    if (created.length) {
      setCostCenterNotifications((items) => [
        ...created
          .filter((req) => !items.some((n) => n.requestId === req.id))
          .map((req) => ({
            id: `${req.id}-CC-NOTICE`,
            recipientAccountId: req.assignedSignatoryAccountId,
            requestId: req.id,
            title: "New Payroll for Cost Center Approval",
            description: `${req.payrollType} (${req.payrollPeriod}) was forwarded by Accounting for your approval.`,
            documentReference: req.documentReference,
            documentType: req.documentType,
            costCenterId: req.costCenterId,
            costCenterName: req.costCenterName,
            createdAt: req.receivedAt,
            read: false,
          })),
        ...items,
      ])
    }
  }, [payrollDrafts])

  // Handoff 6: Cost Center Payroll Approval/Return -> Budget Office & Accounting
  useEffect(() => {
    const payrollRequests = costCenterRequests.filter(
      (req) => req.documentType === "Payroll",
    )
    if (!payrollRequests.length) return

    const approvedPayrolls = payrollRequests.filter(
      (req) => req.state === "Approved",
    )
    const returnedPayrolls = payrollRequests.filter(
      (req) => req.state === "Returned",
    )

    if (approvedPayrolls.length) {
      setBudgetPayrolls((items) => {
        const additions = approvedPayrolls
          .filter((req) => !items.some((p) => p.id === req.relatedPayroll))
          .map((req) => costCenterPayrollToBudgetPayroll(req))
        return additions.length ? [...additions, ...items] : items
      })
      setBudgetNotifications((items) => {
        const additions = approvedPayrolls
          .filter(
            (req) =>
              !items.some(
                (n) => n.eventReference === `${req.id}-BUDGET-READY`,
              ),
          )
          .map((req) => ({
            id: `${req.id}-BUDGET-READY-NOTICE`,
            eventReference: `${req.id}-BUDGET-READY`,
            title: "Approved Payroll Ready for ORAS / BURAS",
            description: `${req.payrollType} (${req.payrollPeriod}) was approved by Cost Center Signatory and is ready for budget preparation.`,
            payrollId: req.relatedPayroll,
            createdAt:
              req.decisions[req.decisions.length - 1]?.recordedAt ??
              new Date().toISOString(),
            read: false,
            action: "prepare" as const,
          }))
        return additions.length ? [...additions, ...items] : items
      })
      setPayrollDrafts((drafts) => {
        let changed = false
        const next = drafts.map((d) => {
          const match = approvedPayrolls.find((r) => r.relatedPayroll === d.id)
          if (!match || d.stage === "Completed") return d
          changed = true
          return { ...d, stage: "Completed" as const }
        })
        return changed ? next : drafts
      })
    }

    if (returnedPayrolls.length) {
      setPayrollDrafts((drafts) => {
        let changed = false
        const next = drafts.map((d) => {
          const match = returnedPayrolls.find((r) => r.relatedPayroll === d.id)
          if (!match || d.stage === "Returned") return d
          changed = true
          return { ...d, stage: "Returned" as const }
        })
        return changed ? next : drafts
      })
      setAccountingNotifications((items) => {
        const additions = returnedPayrolls
          .filter(
            (req) =>
              !items.some((n) => n.id === `CC-RETURN-${req.id}`),
          )
          .map((req) => ({
            id: `CC-RETURN-${req.id}`,
            title: "Payroll Returned by Cost Center",
            description: `${req.documentReference} was returned by ${req.costCenterName}.${req.returnInfo?.remarks ? ` Remarks: ${req.returnInfo.remarks}` : ""}`,
            createdAt: req.returnInfo?.at ?? new Date().toISOString(),
            read: false,
            category: "Approval Return",
            actionLabel: "View Approval Tracking",
            onAction: () => openApprovalTracking(req.relatedPayroll, "return"),
          }))
        return additions.length ? [...additions, ...items] : items
      })
    }
  }, [costCenterRequests])

  // Handoff 8: Budget Document ("Ready for DV") -> Accounting Disbursement Vouchers
  useEffect(() => {
    const readyDocs = budgetDocuments.filter((doc) => doc.stage === "Ready for DV")
    if (!readyDocs.length) return
    const created: DvRecord[] = []
    setDvRecords((items) => {
      const additions = readyDocs
        .filter((doc) => !items.some((dv) => dv.payrollId === doc.payrollId))
        .map((doc) => {
          const matchingPayroll = budgetPayrolls.find(
            (p) => p.id === doc.payrollId,
          )
          const dv = budgetDocToDvRecord(doc, matchingPayroll)
          created.push(dv)
          return dv
        })
      return additions.length ? [...additions, ...items] : items
    })
    if (created.length) {
      setAccountingNotifications((items) => [
        ...created
          .filter((dv) => !items.some((n) => n.id === `DV-READY-${dv.id}`))
          .map((dv) => ({
            id: `DV-READY-${dv.id}`,
            title: "Budget Approved — Ready for DV",
            description: `${dv.budgetDocument.type} ${dv.budgetDocument.reference ?? ""} for ${dv.payrollId} is fully approved. Disbursement Voucher ${dv.id} is ready for review.`,
            createdAt: dv.generatedAt ?? new Date().toISOString(),
            read: false,
            category: "Disbursement Voucher",
            actionLabel: "Review DV",
            onAction: () => openDv(dv.id, "review"),
          })),
        ...items,
      ])
    }
  }, [budgetDocuments, budgetPayrolls])

  const go = (id: string) => {
    if (role === "HR Office" && id === pageId) setHrNavKey((key) => key + 1)
    if (role === "Accounting" && id === "management") {
      setAccountingDraftId(null)
      setAccountingManagementScreen(undefined)
    }
    if (role === "Accounting" && id === "computation")
      setAccountingDraftId(null)
    if (role === "Accounting" && id === "approvals")
      setAccountingApprovalContext({})
    if (role === "Accounting" && id === "vouchers") setAccountingDvContext({})
    if (role === "Accounting" && id === "reports")
      setAccountingReport(undefined)
    if (role === "Accounting" && id === "historical-import")
      setAccountingImportContext({})
    if (role === "Accountant" && id === "dv-review")
      setAccountantReviewContext({})
    if (role === "Accountant" && id === "decision-history")
      setAccountantHistoryContext({})
    if (role === "Immediate Supervisor" && id === "pending")
      setSupervisorQueueTab("awaiting")
    if (role === "Immediate Supervisor" && id === "verification") {
      setSupervisorSubmissionId(null)
      setSupervisorReviewSection(undefined)
    }
    if (role === "Immediate Supervisor" && id === "history")
      setSupervisorHistoryContext({})
    if (role === "Cost Center Signatory" && id === "pending")
      setCostCenterPendingTab("all")
    if (role === "Cost Center Signatory" && id === "review")
      setCostCenterSelectedId(null)
    if (role === "Cost Center Signatory" && id === "history")
      setCostCenterHistoryContext({ tab: "all" })
    if (role === "Budget Office" && id === "approved")
      setBudgetApprovedTab("awaiting")
    if (role === "Budget Office" && id === "oras") {
      setBudgetSelectedPayrollId(null)
      setBudgetSelectedDocumentId(null)
      setBudgetPreparationKey((key) => key + 1)
    }
    if (role === "Budget Office" && id === "tracking")
      setBudgetTrackingContext({ tab: "all" })
    if (role === "Budget Office" && id === "history")
      setBudgetHistoryContext({ tab: "all" })
    if (role === "Office of the Chancellor" && id === "dv")
      setChancellorSelectedDvId(null)
    if (role === "Office of the Chancellor" && id === "history")
      setChancellorHistoryContext({})
    setHrTab(undefined)
    setPageId(id)
    if (window.innerWidth < 1024) setMenu(false)
  }

  const openPayrollComputation = (draftId: string) => {
    setAccountingDraftId(draftId)
    setPageId("computation")
    if (window.innerWidth < 1024) setMenu(false)
  }

  const openPayrollManagement = (
    draftId?: string,
    screen?: "create" | "detail" | "review",
  ) => {
    setAccountingDraftId(draftId ?? null)
    setAccountingManagementScreen(screen)
    setPageId("management")
    if (window.innerWidth < 1024) setMenu(false)
  }

  const openApprovalTracking = (
    recordId?: string,
    view?: "progress" | "return",
  ) => {
    setAccountingApprovalContext({ recordId, view })
    setPageId("approvals")
    if (window.innerWidth < 1024) setMenu(false)
  }

  const openDv = (
    recordId?: string,
    view?: "review" | "progress" | "return",
  ) => {
    setAccountingDvContext({ recordId, view })
    setPageId("vouchers")
    if (window.innerWidth < 1024) setMenu(false)
  }

  const openReport = (
    report?: "register" | "deductions" | "employee" | "processing",
  ) => {
    setAccountingReport(report)
    setPageId("reports")
    if (window.innerWidth < 1024) setMenu(false)
  }

  const openHistoricalImport = (
    tab?: "import" | "history" | "records",
    batchId?: string,
  ) => {
    setAccountingImportContext({ tab, batchId })
    setPageId("historical-import")
    if (window.innerWidth < 1024) setMenu(false)
  }

  const openAccountantReview = (
    dvId?: string,
    tab: AccountantReviewTab = "pending",
  ) => {
    setAccountantReviewContext({ tab, dvId })
    setPageId("dv-review")
    if (window.innerWidth < 1024) setMenu(false)
  }

  const openAccountantHistory = (
    tab?: AccountantHistoryTab,
    decisionId?: string,
  ) => {
    setAccountantHistoryContext({ tab, decisionId })
    setPageId("decision-history")
    if (window.innerWidth < 1024) setMenu(false)
  }

  const openSupervisorPending = (tab: SupervisorQueueTab = "awaiting") => {
    setSupervisorQueueTab(tab)
    setPageId("pending")
    if (window.innerWidth < 1024) setMenu(false)
  }

  const openSupervisorReview = (
    submissionId: string,
    section?: SupervisorReviewSection,
  ) => {
    setSupervisorSubmissionId(submissionId)
    setSupervisorReviewSection(section)
    setPageId("verification")
    if (window.innerWidth < 1024) setMenu(false)
  }

  const openSupervisorHistory = (
    tab?: SupervisorHistoryTab,
    decisionId?: string,
  ) => {
    setSupervisorHistoryContext({ tab, decisionId })
    setPageId("history")
    if (window.innerWidth < 1024) setMenu(false)
  }

  const openCostCenterPending = (tab: CostCenterPendingTab = "all") => {
    setCostCenterPendingTab(tab)
    setPageId("pending")
    if (window.innerWidth < 1024) setMenu(false)
  }

  const openCostCenterReview = (requestId: string) => {
    setCostCenterSelectedId(requestId)
    setPageId("review")
    if (window.innerWidth < 1024) setMenu(false)
  }

  const openCostCenterHistory = (
    tab: CostCenterHistoryTab = "all",
    decisionId?: string,
  ) => {
    setCostCenterHistoryContext({ tab, decisionId })
    setPageId("pending")
    if (window.innerWidth < 1024) setMenu(false)
  }

  const openBudgetApproved = (tab: BudgetApprovedTab = "awaiting") => {
    setBudgetApprovedTab(tab)
    setPageId("approved")
    if (window.innerWidth < 1024) setMenu(false)
  }

  const openBudgetPreparation = (payrollId: string, documentId?: string) => {
    setBudgetSelectedPayrollId(payrollId)
    setBudgetSelectedDocumentId(documentId ?? null)
    setBudgetPreparationKey((key) => key + 1)
    setPageId("oras")
    if (window.innerWidth < 1024) setMenu(false)
  }

  const openBudgetTracking = (
    documentId?: string,
    tab: BudgetTrackingTab = "all",
  ) => {
    setBudgetTrackingContext({ tab, documentId })
    setPageId("approved")
    if (window.innerWidth < 1024) setMenu(false)
  }

  const openBudgetHistory = (
    documentId?: string,
    tab: BudgetHistoryTab = "all",
  ) => {
    setBudgetHistoryContext({ tab, documentId })
    setPageId("approved")
    if (window.innerWidth < 1024) setMenu(false)
  }

  const openChancellorReview = (dvId?: string) => {
    setChancellorSelectedDvId(dvId ?? null)
    setPageId("dv")
    if (window.innerWidth < 1024) setMenu(false)
  }

  const openChancellorHistory = (
    tab?: ChancellorHistoryTab,
    decisionId?: string,
  ) => {
    setChancellorHistoryContext({ tab, decisionId })
    setPageId("dv")
    if (window.innerWidth < 1024) setMenu(false)
  }

  const returnToPayrollManagement = (draftId?: string, review = false) => {
    setAccountingDraftId(draftId ?? null)
    setAccountingManagementScreen(
      draftId ? (review ? "review" : "detail") : undefined,
    )
    setPageId("management")
    if (window.innerWidth < 1024) setMenu(false)
  }

  const goHr = (id: string, tab?: string) => {
    go(id)
    setHrTab(tab)
  }

  // Opens a page, optionally focused on one submission (Dashboard cards, notifications).
  const goToSubmission = (id: string, submissionId?: string) => {
    if (submissionId && id === "status") setStatusSubmissionId(submissionId)
    if (submissionId && id === "submissions")
      setDetailSubmissionId(submissionId)
    go(id)
  }

  // Corrects a returned submission in place: earlier versions and the return history are kept and persisted.
  const resubmitSubmission = async (
    id: string,
    files: string[],
    uploadedAttachments?: SubmissionAttachmentPayload[],
  ) => {
    const existingItem = employeeSubmissions.find((item) => item.id === id)
    const nextVersions = [
      ...(existingItem?.versions ?? []),
      {
        version: (existingItem?.versions?.length ?? 0) + 1,
        submittedOn: DEMO_TODAY,
        files,
      },
    ]
    const nextResubmittedOn = [...(existingItem?.resubmittedOn ?? []), DEMO_TODAY]

    const updatedFromServer = await submissionsApi.update(id, {
      status: "Submitted",
      versions: nextVersions,
      resubmittedOn: nextResubmittedOn,
      ...(uploadedAttachments && uploadedAttachments.length > 0
        ? { attachments: uploadedAttachments }
        : {}),
    })

    setEmployeeSubmissions((items) =>
      items.map((item) => (item.id === id ? updatedFromServer : item)),
    )
    const resubmittedAt = `${DEMO_TODAY}T09:00:00+08:00`
    const applyResubmit = (items: VerificationSubmission[]) =>
      items.map((item) => {
        if (item.id !== id || item.status !== "Returned") return item
        return {
          ...item,
          status: "Submitted" as const,
          submittedAt: resubmittedAt,
          resubmittedAt,
          attachments:
            uploadedAttachments && uploadedAttachments.length > 0
              ? uploadedAttachments.map((att) => ({
                  requirementId: att.requirementId,
                  filename: att.filename,
                  documentType: att.documentType,
                  available: true,
                  previewAvailable: true,
                  uploadedAt: resubmittedAt,
                }))
              : item.attachments.map((attachment, index) =>
                  index === 0 && files[0]
                    ? {
                        ...attachment,
                        filename: files[0],
                        uploadedAt: resubmittedAt,
                        version: (attachment.version ?? 1) + 1,
                        previousVersions: [
                          ...(attachment.previousVersions ?? []),
                          {
                            version: attachment.version ?? 1,
                            filename: attachment.filename,
                            uploadedAt: attachment.uploadedAt,
                          },
                        ],
                      }
                    : attachment,
                ),
        }
      })
    setVerificationSubmissions(applyResubmit)
    setSupervisorSubmissions(applyResubmit)
  }

  const markNotificationRead = (id: string) => {
    persistReadNoticeIds(user.username, [id])
    setEmployeeNotifications((items) =>
      items.map((item) => (item.id === id ? { ...item, read: true } : item)),
    )
  }

  const markAllNotificationsRead = () => {
    persistReadNoticeIds(
      user.username,
      employeeNotifications.map((item) => item.id),
    )
    setEmployeeNotifications((items) =>
      items.map((item) => ({ ...item, read: true })),
    )
  }

  const releasePayroll = async (
    selected: CashierPayroll,
    acknowledgments: {
      documentsReviewed: boolean
      signaturesHandledExternally: boolean
      landBankHandledExternally: boolean
    },
    confirmed: boolean,
    meta?: { adaReference?: string; channel?: string },
  ): Promise<
    | { ok: true; releasedBy: string; releasedAt: string }
    | {
        ok: false
        error: string
      }
  > => {
    const latest = cashierPayrolls.find((item) => item.id === selected.id)
    if (!latest)
      return {
        ok: false,
        error: "The selected payroll could not be found.",
      }
    const result = releaseCashierPayroll({
      record: latest,
      actor: {
        id: user.accountId ?? user.username,
        name: user.name,
        authorized:
          user.roles.includes("Cashier") ||
          user.roles.includes("System Administrator"),
      },
      acknowledgments,
      confirmed,
      releasedAt: new Date().toISOString(),
    })
    if (!result.ok) return result

    const numericPayrollId = parseInt(String(selected.id).replace(/\D/g, ""), 10)
    if (!isNaN(numericPayrollId)) {
      try {
        await disbursementApi.release(numericPayrollId, {
          adaAdcaNumber: meta?.adaReference,
          method: meta?.channel || "ADA",
          releaseEvent: result.event,
          auditEvent: result.audit,
          acknowledgments,
        })
      } catch (e: any) {
        console.error("Failed to persist disbursement release:", e)
        return {
          ok: false,
          error:
            e?.message ||
            "Failed to release payroll and publish payslips in PostgreSQL.",
        }
      }
    }

    setCashierPayrolls((items) =>
      items.map((item) =>
        item.id === result.record.id ? result.record : item,
      ),
    )
    setDvRecords((items) =>
      items.map((item) =>
        item.id !== result.record.dvId
          ? item
          : {
              ...item,
              releaseStatus: "Released",
              currentHolder: "Cashier Office — Released",
              events: item.events.some((event) => event.id === result.event.id)
                ? item.events
                : [
                    ...item.events,
                    {
                      id: result.event.id,
                      at: result.event.releasedAt,
                      office: "Cashier Office",
                      user: result.event.cashierName,
                      action: "Payroll marked Released",
                      remarks:
                        "Payroll release transition recorded.",
                    },
                  ],
            },
      ),
    )
    setCashierAuditEvents((items) =>
      items.some((item) => item.id === result.audit.id)
        ? items
        : [result.audit, ...items],
    )
    setPublishedPayslips((items) => [
      ...items,
      ...result.payslips.filter(
        (payslip) => !items.some((item) => item.id === payslip.id),
      ),
    ])
    setCashierNotifications((items) => {
      if (items.some((item) => item.eventReference === result.event.id))
        return items
      return [
        {
          id: `${result.event.id}-NOTICE`,
          eventReference: result.event.id,
          payrollId: result.record.id,
          dvId: result.record.dvId,
          title: "Payroll Release Recorded",
          description: `${result.record.id} was marked Released and its generated document references were locked.`,
          createdAt: result.event.releasedAt,
          read: false,
          action: "history",
        },
        ...items,
      ]
    })
    setEmployeeNotifications((items) => {
      const noticeId = `${result.event.id}-EMP-PAYSLIP`
      if (items.some((item) => item.id === noticeId)) return items
      return [
        {
          id: noticeId,
          title: "Payroll Released — Payslip Available",
          message: `Payroll ${result.record.id} (${result.record.period}) has been released by the Cashier Office. Your official payslip is now available in My Payslips.`,
          date: result.event.releasedAt.slice(0, 10),
          time: new Date(result.event.releasedAt).toLocaleTimeString("en-PH", {
            hour: "numeric",
            minute: "2-digit",
          }),
          read: false,
          icon: "mail",
          tone: "success",
          destination: "payslips",
          actionLabel: "View Payslip",
        },
        ...items,
      ]
    })
    return {
      ok: true,
      releasedBy: `${result.event.cashierName} · ${result.event.cashierUserId}`,
      releasedAt: result.event.releasedAt,
    }
  }

  const activeUnreadCount =
    role === "Employee"
      ? myNotifications.filter((n) => !n.read).length
      : role === "Immediate Supervisor"
        ? mySupervisorNotifications.filter((n) => !n.read).length
        : role === "HR Office"
          ? hrNotifications.filter((n) => !n.read).length
          : role === "Accounting"
            ? accountingNotifications.filter((n) => !n.read).length
            : role === "Accountant"
              ? accountantNotifications.filter(
                  (n) => n.recipientUsername === user.username && !n.read,
                ).length
              : role === "Cost Center Signatory"
                ? costCenterNotifications.filter((n) => !n.read).length
                : role === "Budget Office"
                  ? budgetNotifications.filter((n) => !n.read).length
                  : role === "Office of the Chancellor"
                    ? chancellorNotifications.filter((n) => !n.read).length
                    : cashierNotifications.filter((n) => !n.read).length

  return (
    <div className={dark ? "dark" : undefined}>
      <div className="min-h-dvh bg-canvas text-text flex">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:z-[70] focus:top-3 focus:left-3 focus:rounded-control focus:bg-accent focus:text-on-accent focus:px-4 focus:py-2 focus:text-sm focus:font-semibold"
        >
          Skip to main content
        </a>

        {menu && (
          <div className="fixed inset-0 z-40 lg:static lg:inset-auto lg:z-auto lg:shrink-0">
            <div
              className="absolute inset-0 bg-deep/30 lg:hidden"
              onClick={() => setMenu(false)}
              aria-hidden="true"
            />
            <aside
              aria-label="Menu"
              className="on-dark absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-[#0f2342] text-white flex flex-col pt-[env(safe-area-inset-top)] border-r border-white/10 shadow-xl overflow-x-hidden lg:sticky lg:top-0 lg:h-dvh lg:w-[17rem] lg:max-w-none print:hidden"
            >
              <div className="h-[3px] w-full msu-gold-stripe shrink-0" aria-hidden="true" />
              <div className="flex items-center gap-3 px-4 py-4 shrink-0 border-b border-white/10">
                <span className="rounded-full bg-white/10 p-1 ring-2 ring-[#e5b74a]/45 shrink-0 shadow-sm">
                  <img
                    src={logo}
                    alt="Mindanao State University at Naawan seal"
                    className="size-9 shrink-0"
                  />
                </span>
                <div className="min-w-0 leading-tight">
                  <p className="font-bold text-[15px] tracking-tight text-white">
                    MSU–Naawan
                  </p>
                  <p className="text-[11px] font-medium text-[#e5b74a] truncate mt-0.5">
                    {portalName[role]} Portal
                  </p>
                </div>
              </div>
              <div className="px-3 py-4 overflow-y-auto flex-1">
                <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                  Navigation
                </p>
                <nav
                  aria-label={`${portalName[role]} portal`}
                  className="grid gap-1"
                >
                  {items
                    .filter((n) => !n.hiddenInNav && n.id !== "notifications")
                    .map((n) => {
                    const active = n.id === current.id
                    return (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => go(n.id)}
                        aria-current={active ? "page" : undefined}
                        className={clsx(
                          "flex items-center gap-3 min-h-10.5 py-2 px-3 rounded-control text-[13.5px] cursor-pointer transition-all border-l-[3px]",
                          active
                            ? "bg-white/12 text-white font-semibold border-[#e5b74a] shadow-[inset_0_1px_0_rgb(255_255_255/0.08)]"
                            : "border-transparent text-slate-300 hover:bg-white/[0.07] hover:text-white font-medium",
                        )}
                      >
                        <Icon
                          name={n.icon}
                          size={18}
                          className={clsx(
                            "shrink-0",
                            active ? "text-[#e5b74a]" : "text-slate-400",
                          )}
                        />
                        <span className="flex-1 text-left truncate">{n.label}</span>
                      </button>
                    )
                  })}
                </nav>
              </div>
              <div className="mt-auto p-3 border-t border-white/10 grid gap-2.5 bg-[#0b1b34]/70">
                <div className="rounded-control bg-white/[0.06] border border-white/10 px-3.5 py-3">
                  <p className="text-[10px] uppercase tracking-[0.11em] font-bold text-[#e5b74a]">
                    Authorized Office
                  </p>
                  <p className="mt-1 text-xs font-semibold text-white truncate">
                    {portalName[role]}
                  </p>
                  <p className="text-[11px] text-slate-300/80 truncate mt-0.5">
                    {user.office}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onSignOut}
                  className="flex items-center gap-2.5 h-10 w-full rounded-control border border-white/10 bg-white/[0.04] px-3 text-xs font-semibold text-slate-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                >
                  <Icon name="logout" size={16} className="shrink-0 text-slate-400" />
                  <span className="flex-1 text-left">Sign Out</span>
                </button>
              </div>
            </aside>
          </div>
        )}

        <div className="flex-1 min-w-0 flex flex-col">
          <header className="sticky top-0 z-20 bg-surface/95 backdrop-blur-md border-b border-border shadow-[0_1px_2px_rgb(15_35_66/0.04)] pt-[env(safe-area-inset-top)] print:hidden">
            <div className="h-16 px-3 sm:px-6 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMenu((m) => !m)}
                aria-label={menu ? "Hide menu" : "Show menu"}
                aria-expanded={menu}
                className="size-9.5 grid place-items-center rounded-control text-text-muted hover:text-text hover:bg-info-soft cursor-pointer transition-colors"
              >
                <Icon name="menu" size={19} />
              </button>
              <div className="flex-1 min-w-0 flex items-center gap-2">
                <span className="hidden md:inline-flex items-center rounded-md bg-info-soft border border-primary/15 px-2 py-0.5 text-[11px] font-bold tracking-tight text-primary shrink-0">
                  MSU–Naawan
                </span>
                <p className="min-w-0 text-sm sm:text-[15px] font-semibold truncate text-text">
                  {portalName[role]}
                  <span className="hidden sm:inline text-text-muted font-normal">
                    {" "}
                    / {onAccount ? "My Account" : current.label}
                  </span>
                </p>
              </div>
              {headerLeftOfBell}
              {(() => {
                const recent =
                  role === "Employee"
                    ? myNotifications.map((n) => ({
                        id: n.id,
                        title: n.title,
                        description: n.message,
                        createdAt: n.date.includes("T")
                          ? n.date
                          : `${n.date}T08:00:00+08:00`,
                        read: n.read,
                        onAction: () => {
                          markNotificationRead(n.id)
                          goToSubmission(n.destination, n.submissionId)
                        },
                      }))
                    : role === "Immediate Supervisor"
                      ? mySupervisorNotifications.map((n) => ({
                          id: n.id,
                          title: n.title,
                          description: n.description,
                          createdAt: n.createdAt,
                          read: n.read,
                          onAction: () => {
                            persistReadNoticeIds(user.username, [n.id])
                            setSupervisorNotifications((prev) =>
                              prev.map((item) =>
                                item.id === n.id
                                  ? { ...item, read: true }
                                  : item,
                              ),
                            )
                            openSupervisorReview(n.submissionId, n.targetSection)
                          },
                        }))
                      : role === "HR Office"
                        ? hrNotifications.map((n) => ({
                            id: n.id,
                            title: n.title,
                            description: n.description,
                            createdAt: n.createdAt,
                            read: n.read,
                            onAction: () => {
                              persistReadNoticeIds(user.username, [n.id])
                              setHrNotifications((prev) =>
                                prev.map((item) =>
                                  item.id === n.id
                                    ? { ...item, read: true }
                                    : item,
                                ),
                              )
                              go("verification")
                            },
                          }))
                        : role === "Accounting"
                          ? accountingNotifications.map((n) => ({
                              id: n.id,
                              title: n.title,
                              description: n.description,
                              createdAt: n.createdAt,
                              read: n.read,
                              onAction: () => {
                                persistReadNoticeIds(user.username, [n.id])
                                setAccountingNotifications((prev) =>
                                  prev.map((item) =>
                                    item.id === n.id
                                      ? { ...item, read: true }
                                      : item,
                                  ),
                                )
                                if (/DV/i.test(n.title)) go("vouchers")
                                else go("management")
                              },
                            }))
                          : role === "Accountant"
                            ? accountantNotifications
                                .filter((n) => n.recipientUsername === user.username)
                                .map((n) => ({
                                  id: n.id,
                                  title: n.title,
                                  description: n.description,
                                  createdAt: n.createdAt,
                                  read: n.read,
                                  onAction: () => {
                                    persistReadNoticeIds(user.username, [n.id])
                                    setAccountantNotifications((prev) =>
                                      prev.map((item) =>
                                        item.id === n.id
                                          ? { ...item, read: true }
                                          : item,
                                      ),
                                    )
                                    openAccountantReview(n.relatedDvId)
                                  },
                                }))
                            : role === "Cost Center Signatory"
                              ? costCenterNotifications.map((n) => ({
                                  id: n.id,
                                  title: n.title,
                                  description: n.description,
                                  createdAt: n.createdAt,
                                  read: n.read,
                                  onAction: () => {
                                    persistReadNoticeIds(user.username, [n.id])
                                    setCostCenterNotifications((prev) =>
                                      prev.map((item) =>
                                        item.id === n.id
                                          ? { ...item, read: true }
                                          : item,
                                      ),
                                    )
                                    openCostCenterReview(n.requestId)
                                  },
                                }))
                              : role === "Budget Office"
                                ? budgetNotifications.map((n) => ({
                                    id: n.id,
                                    title: n.title,
                                    description: n.description,
                                    createdAt: n.createdAt,
                                    read: n.read,
                                    onAction: () => {
                                      persistReadNoticeIds(user.username, [n.id])
                                      setBudgetNotifications((prev) =>
                                        prev.map((item) =>
                                          item.id === n.id
                                            ? { ...item, read: true }
                                            : item,
                                        ),
                                      )
                                      if (n.action === "prepare" && n.payrollId) {
                                        openBudgetPreparation(n.payrollId)
                                      } else if (n.documentId) {
                                        openBudgetTracking(n.documentId)
                                      } else {
                                        openBudgetApproved("awaiting")
                                      }
                                    },
                                  }))
                                : role === "Office of the Chancellor"
                                  ? chancellorNotifications.map((n) => ({
                                      id: n.id,
                                      title: n.title,
                                      description: n.description,
                                      createdAt: n.createdAt,
                                      read: n.read,
                                      onAction: () => {
                                        persistReadNoticeIds(user.username, [n.id])
                                        setChancellorNotifications((prev) =>
                                          prev.map((item) =>
                                            item.id === n.id
                                              ? { ...item, read: true }
                                              : item,
                                          ),
                                        )
                                        openChancellorReview(n.dvId)
                                      },
                                    }))
                                  : cashierNotifications.map((n) => ({
                                      id: n.id,
                                      title: n.title,
                                      description: n.description,
                                      createdAt: n.createdAt,
                                      read: n.read,
                                      onAction: () => {
                                        persistReadNoticeIds(user.username, [n.id])
                                        setCashierNotifications((prev) =>
                                          prev.map((item) =>
                                            item.id === n.id
                                              ? { ...item, read: true }
                                              : item,
                                          ),
                                        )
                                        setCashierSelectedPayrollId(n.payrollId)
                                        go("payroll-release")
                                      },
                                    }))

                const handleMarkAll = () => {
                  const ids = recent.map((item) => item.id)
                  persistReadNoticeIds(user.username, ids)
                  if (role === "Employee") markAllNotificationsRead()
                  else if (role === "Immediate Supervisor") {
                    setSupervisorNotifications((items) =>
                      items.map((item) => ({ ...item, read: true })),
                    )
                  } else if (role === "HR Office") {
                    setHrNotifications((items) =>
                      items.map((item) => ({ ...item, read: true })),
                    )
                  } else if (role === "Accounting") {
                    setAccountingNotifications((items) =>
                      items.map((item) => ({ ...item, read: true })),
                    )
                  } else if (role === "Accountant") {
                    setAccountantNotifications((items) =>
                      items.map((item) => ({ ...item, read: true })),
                    )
                  } else if (role === "Cost Center Signatory") {
                    setCostCenterNotifications((items) =>
                      items.map((item) => ({ ...item, read: true })),
                    )
                  } else if (role === "Budget Office") {
                    setBudgetNotifications((items) =>
                      items.map((item) => ({ ...item, read: true })),
                    )
                  } else if (role === "Office of the Chancellor") {
                    setChancellorNotifications((items) =>
                      items.map((item) => ({ ...item, read: true })),
                    )
                  } else {
                    setCashierNotifications((items) =>
                      items.map((item) => ({ ...item, read: true })),
                    )
                  }
                }

                return (
                  <PortalHeaderBell
                    unreadCount={activeUnreadCount}
                    recent={recent}
                    onMarkAllRead={handleMarkAll}
                    onOpenAll={() => go("notifications")}
                  />
                )
              })()}
              <ThemeToggle dark={dark} onToggle={() => setDark((d) => !d)} />
              <PortalAccountMenu
                user={user}
                roleLabel={portalName[role]}
                onMyAccount={() => go("account")}
                onSignOut={onSignOut}
              />
            </div>
          </header>

          <main
            id="main"
            className="flex-1 px-4 sm:px-6 lg:px-8 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
          >
            <div
              className={clsx(
                "mx-auto w-full transition-[max-width] duration-200",
                menu ? "max-w-6xl" : "max-w-[96rem]",
              )}
            >
              {onAccount ? (
                <div className="grid gap-6">
                  <PortalPageHeader
                    title="My Account"
                    subtitle="Manage your personal information, official profile details, and account security."
                  />
                  <MyAccount
                    key={role}
                    hideHeading
                    profile={profileFor(user, portalName[role])}
                    extraInfo={
                      role === "Employee" && currentHrEmployee
                        ? [
                            {
                              label: "Department / Office",
                              value: currentHrEmployee.office,
                            },
                            {
                              label: "Classification & Employment",
                              value: `${currentHrEmployee.classification} · ${currentHrEmployee.employmentType}`,
                            },
                            {
                              label: "Immediate Supervisor",
                              value: currentHrEmployee.supervisor,
                            },
                            {
                              label: "Position / Title",
                              value: currentHrEmployee.position,
                            },
                          ]
                        : [
                            {
                              label: "Assigned Office / Unit",
                              value: user.office,
                            },
                            {
                              label: "Account Status",
                              value: "Active",
                            },
                          ]
                    }
                  />
                </div>
              ) : role === "Employee" && current.id === "dashboard" ? (
                <EmployeeDashboard
                  user={user}
                  employee={currentHrEmployee}
                  submissions={mySubmissions}
                  notifications={myNotifications}
                  payslipRecords={publishedPayslips}
                  onNavigate={goToSubmission}
                  onCorrect={(id) => {
                    setResubmitRequestId(id)
                    go("submissions")
                  }}
                  onStartSubmission={() => {
                    setOpenNewSubmission(true)
                    go("submissions")
                  }}
                />
              ) : role === "Employee" && current.id === "submissions" ? (
                <MySubmissions
                  submissions={mySubmissions}
                  employee={currentHrEmployee}
                  dbRequirements={payrollRequirements}
                  onResubmit={resubmitSubmission}
                  onAddSubmission={(submission) => {
                    setEmployeeSubmissions((items) => [submission, ...items])
                    const verSub = submissionToVerification(
                      submission,
                      currentHrEmployee,
                    )
                    setSupervisorSubmissions((items) => [verSub, ...items])
                    setSupervisorNotifications((items) => [
                      {
                        id: `${submission.id}-SUP-NEW`,
                        recipientAccountId: user.accountId ?? "DEMO-SUP-001",
                        recipientUsername: "supervisor.demo",
                        submissionId: submission.id,
                        employeeId: verSub.employeeId,
                        title: "New Employee Submission",
                        description: `${currentHrEmployee?.name ?? user.name} submitted ${submission.payrollType} (${submission.period}) for Supervisor validation.`,
                        createdAt: verSub.submittedAt,
                        read: false,
                        eventReference: `${submission.id}-SUBMITTED`,
                      },
                      ...items,
                    ])
                  }}
                  onViewStatus={(id) => {
                    setStatusSubmissionId(id)
                    go("status")
                  }}
                  initialDetailId={detailSubmissionId}
                  initialResubmitId={resubmitRequestId}
                  initialOpenNew={openNewSubmission}
                  onDetailOpened={() => {
                    setDetailSubmissionId(null)
                    setResubmitRequestId(null)
                    setOpenNewSubmission(false)
                  }}
                />
              ) : role === "Employee" && current.id === "status" ? (
                <SubmissionStatus
                  submissions={mySubmissions}
                  selectedId={statusSubmissionId}
                  payslipRecords={publishedPayslips}
                  onBack={() => go("submissions")}
                  onOpenDetails={(id) => {
                    setDetailSubmissionId(id)
                    go("submissions")
                  }}
                />
              ) : role === "Employee" && current.id === "payslips" ? (
                <MyPayslips
                  employee={
                    currentHrEmployee
                      ? toEmployeeRecord(currentHrEmployee)
                      : null
                  }
                  records={publishedPayslips}
                />
              ) : role === "Employee" && current.id === "notifications" ? (
                <EmployeeNotifications
                  notifications={myNotifications}
                  onRead={markNotificationRead}
                  onMarkAllRead={markAllNotificationsRead}
                  onNavigate={goToSubmission}
                />
              ) : role === "Immediate Supervisor" &&
                current.id === "dashboard" ? (
                <SupervisorDashboardComplete
                  submissions={supervisorSubmissions}
                  employees={hrEmployees}
                  user={user}
                  onPending={openSupervisorPending}
                  onReview={openSupervisorReview}
                  onHistory={openSupervisorHistory}
                  onNotifications={() => go("notifications")}
                />
              ) : role === "Immediate Supervisor" &&
                current.id === "pending" ? (
                <SupervisorPending
                  key={supervisorQueueTab}
                  submissions={supervisorSubmissions}
                  employees={hrEmployees}
                  user={user}
                  initialTab={supervisorQueueTab}
                  onReview={openSupervisorReview}
                />
              ) : role === "Immediate Supervisor" &&
                current.id === "verification" ? (
                <SupervisorVerification
                  key={`${supervisorSubmissionId ?? "none"}-${supervisorReviewSection ?? "default"}`}
                  submissions={supervisorSubmissions}
                  setSubmissions={setSupervisorSubmissions}
                  employees={hrEmployees}
                  user={user}
                  setNotifications={setSupervisorNotifications}
                  onSubmissionChanged={handleSupervisorSubmissionChanged}
                  selectedId={supervisorSubmissionId}
                  initialSection={supervisorReviewSection}
                  onBrowse={() => openSupervisorPending()}
                  onHistory={openSupervisorHistory}
                  onNext={() => openSupervisorPending()}
                />
              ) : role === "Immediate Supervisor" &&
                current.id === "history" ? (
                <SupervisorHistory
                  key={`${supervisorHistoryContext.tab ?? "all"}-${supervisorHistoryContext.decisionId ?? "none"}`}
                  submissions={supervisorSubmissions}
                  employees={hrEmployees}
                  user={user}
                  initialTab={supervisorHistoryContext.tab}
                  initialDecisionId={supervisorHistoryContext.decisionId}
                  onViewSubmission={openSupervisorReview}
                />
              ) : role === "Immediate Supervisor" &&
                current.id === "notifications" ? (
                <SupervisorNotifications
                  notifications={mySupervisorNotifications}
                  setNotifications={setSupervisorNotifications}
                  employees={hrEmployees}
                  onView={openSupervisorReview}
                />
              ) : role === "Cost Center Signatory" &&
                current.id === "dashboard" ? (
                <CostCenterDashboard
                  requests={costCenterRequests}
                  history={costCenterHistory}
                  budgetDocuments={budgetDocuments}
                  dvRecords={dvRecords}
                  user={user}
                  onPending={openCostCenterPending}
                  onReview={openCostCenterReview}
                  onHistory={openCostCenterHistory}
                />
              ) : role === "Cost Center Signatory" &&
                current.id === "pending" ? (
                <CostCenterPending
                  key={costCenterPendingTab}
                  requests={costCenterRequests}
                  user={user}
                  initialTab={costCenterPendingTab}
                  onReview={openCostCenterReview}
                />
              ) : role === "Cost Center Signatory" &&
                current.id === "review" ? (
                <CostCenterReview
                  key={costCenterSelectedId ?? "none"}
                  requests={costCenterRequests}
                  setRequests={setCostCenterRequests}
                  history={costCenterHistory}
                  setHistory={setCostCenterHistory}
                  notifications={costCenterNotifications}
                  setNotifications={setCostCenterNotifications}
                  user={user}
                  selectedId={costCenterSelectedId}
                  onBrowse={() => openCostCenterPending()}
                  onHistory={openCostCenterHistory}
                />
              ) : role === "Cost Center Signatory" &&
                current.id === "history" ? (
                <CostCenterHistory
                  key={`${costCenterHistoryContext.tab}-${costCenterHistoryContext.decisionId ?? "none"}`}
                  history={costCenterHistory}
                  user={user}
                  initialTab={costCenterHistoryContext.tab}
                  initialDecisionId={costCenterHistoryContext.decisionId}
                />
              ) : role === "Cost Center Signatory" &&
                current.id === "notifications" ? (
                <CostCenterNotifications
                  notifications={costCenterNotifications}
                  setNotifications={setCostCenterNotifications}
                  user={user}
                  onReview={openCostCenterReview}
                />
              ) : role === "Budget Office" && current.id === "dashboard" ? (
                <BudgetDashboard
                  payrolls={budgetPayrolls}
                  documents={budgetDocuments}
                  costCenterRequests={costCenterRequests}
                  dvRecords={dvRecords}
                  user={user}
                  onApproved={openBudgetApproved}
                  onPrepare={openBudgetPreparation}
                  onReview={openBudgetPreparation}
                  onTrack={openBudgetTracking}
                  onHistory={openBudgetHistory}
                />
              ) : role === "Budget Office" && current.id === "approved" ? (
                <BudgetApprovedPayrolls
                  key={budgetApprovedTab}
                  payrolls={budgetPayrolls}
                  documents={budgetDocuments}
                  initialTab={budgetApprovedTab}
                  onPrepare={openBudgetPreparation}
                  onTrack={openBudgetTracking}
                />
              ) : role === "Budget Office" && current.id === "oras" ? (
                <BudgetPreparation
                  key={budgetPreparationKey}
                  payrolls={budgetPayrolls}
                  documents={budgetDocuments}
                  setDocuments={setBudgetDocuments}
                  costCenterRequests={costCenterRequests}
                  setCostCenterRequests={setCostCenterRequests}
                  costCenterHistory={costCenterHistory}
                  costCenterNotifications={costCenterNotifications}
                  setCostCenterNotifications={setCostCenterNotifications}
                  notifications={budgetNotifications}
                  setNotifications={setBudgetNotifications}
                  user={user}
                  selectedPayrollId={budgetSelectedPayrollId}
                  selectedDocumentId={budgetSelectedDocumentId}
                  onBrowse={() => openBudgetApproved("all")}
                  onTrack={openBudgetTracking}
                  onHistory={openBudgetHistory}
                />
              ) : role === "Budget Office" && current.id === "tracking" ? (
                <BudgetApprovalTracking
                  key={`${budgetTrackingContext.tab}-${budgetTrackingContext.documentId ?? "none"}`}
                  payrolls={budgetPayrolls}
                  documents={budgetDocuments}
                  costCenterRequests={costCenterRequests}
                  costCenterHistory={costCenterHistory}
                  initialTab={budgetTrackingContext.tab}
                  initialDocumentId={budgetTrackingContext.documentId}
                  onReviewReturn={openBudgetPreparation}
                />
              ) : role === "Budget Office" && current.id === "history" ? (
                <BudgetDocumentHistory
                  key={`${budgetHistoryContext.tab}-${budgetHistoryContext.documentId ?? "none"}`}
                  documents={budgetDocuments}
                  payrolls={budgetPayrolls}
                  initialTab={budgetHistoryContext.tab}
                  initialDocumentId={budgetHistoryContext.documentId}
                  onEdit={openBudgetPreparation}
                  onTrack={openBudgetTracking}
                />
              ) : role === "Budget Office" && current.id === "notifications" ? (
                <BudgetNotifications
                  notifications={budgetNotifications}
                  setNotifications={setBudgetNotifications}
                  onPayroll={(payrollId) => {
                    setBudgetApprovedTab("all")
                    setPageId("approved")
                    setBudgetSelectedPayrollId(payrollId)
                  }}
                  onPrepare={(payrollId) => openBudgetPreparation(payrollId)}
                  onReturn={(documentId) => {
                    const document = budgetDocuments.find(
                      (item) => item.id === documentId,
                    )
                    if (document)
                      openBudgetPreparation(document.payrollId, document.id)
                  }}
                  onTrack={openBudgetTracking}
                />
              ) : role === "Office of the Chancellor" &&
                current.id === "dashboard" ? (
                <ChancellorDashboard
                  records={dvRecords}
                  user={user}
                  onReview={openChancellorReview}
                  onHistory={openChancellorHistory}
                />
              ) : role === "Office of the Chancellor" && current.id === "dv" ? (
                <ChancellorDvReview
                  key={chancellorSelectedDvId ?? "queue"}
                  records={dvRecords}
                  setRecords={setDvRecords}
                  user={user}
                  initialDvId={chancellorSelectedDvId}
                  onHistory={openChancellorHistory}
                  onDashboard={() => go("dashboard")}
                />
              ) : role === "Office of the Chancellor" &&
                current.id === "history" ? (
                <ChancellorDecisionHistory
                  key={`${chancellorHistoryContext.tab ?? "all"}-${chancellorHistoryContext.decisionId ?? "none"}`}
                  records={dvRecords}
                  initialTab={chancellorHistoryContext.tab}
                  initialDecisionId={chancellorHistoryContext.decisionId}
                />
              ) : role === "Office of the Chancellor" &&
                current.id === "notifications" ? (
                <ChancellorNotifications
                  notifications={chancellorNotifications}
                  setNotifications={setChancellorNotifications}
                  records={dvRecords}
                  onReview={openChancellorReview}
                  onDecision={(decisionId) =>
                    openChancellorHistory(undefined, decisionId)
                  }
                />
              ) : role === "Cashier" ? (
                <CashierPortal
                  page={current.id}
                  records={cashierPayrolls}
                  user={user}
                  audits={cashierAuditEvents}
                  setAudits={setCashierAuditEvents}
                  notifications={cashierNotifications}
                  setNotifications={setCashierNotifications}
                  selectedId={cashierSelectedPayrollId}
                  setSelectedId={setCashierSelectedPayrollId}
                  onNavigate={go}
                  onRelease={releasePayroll}
                />
              ) : role === "HR Office" && current.id === "dashboard" ? (
                <HrDashboard
                  key={`${hrNavKey}`}
                  employees={hrEmployees}
                  submissions={verificationSubmissions}
                  attendance={attendanceState}
                  transmittals={transmittalRecords}
                  payrollDrafts={payrollDrafts}
                  budgetDocuments={budgetDocuments}
                  dvRecords={dvRecords}
                  onNavigate={goHr}
                />
              ) : role === "Accountant" && current.id === "dashboard" ? (
                <AccountantDashboard
                  records={dvRecords}
                  user={user}
                  onReview={(dvId) => openAccountantReview(dvId)}
                  onHistory={openAccountantHistory}
                  onNotifications={() => go("notifications")}
                />
              ) : role === "Accountant" && current.id === "dv-review" ? (
                <AccountantDvReview
                  records={dvRecords}
                  setRecords={setDvRecords}
                  user={user}
                  initialTab={accountantReviewContext.tab}
                  initialDvId={accountantReviewContext.dvId}
                  onHistory={openAccountantHistory}
                  onPending={() => openAccountantReview()}
                  setNotifications={setAccountantNotifications}
                />
              ) : role === "Accountant" && current.id === "decision-history" ? (
                <AccountantDecisionHistory
                  records={dvRecords}
                  user={user}
                  initialTab={accountantHistoryContext.tab}
                  initialDecisionId={accountantHistoryContext.decisionId}
                />
              ) : role === "Accountant" && current.id === "notifications" ? (
                <AccountantNotifications
                  notifications={accountantNotifications.filter(
                    (item) => item.recipientUsername === user.username,
                  )}
                  setNotifications={setAccountantNotifications}
                  onViewDv={(dvId) => openAccountantReview(dvId)}
                />
              ) : role === "HR Office" && current.id === "records" ? (
                <EmployeeRecords
                  key={`${hrNavKey}`}
                  employees={hrEmployees}
                  setEmployees={setHrEmployees}
                />
              ) : role === "HR Office" && current.id === "verification" ? (
                <DocumentVerification
                  key={`${hrNavKey}`}
                  employees={hrEmployees}
                  submissions={verificationSubmissions}
                  setSubmissions={setVerificationSubmissions}
                  initialTab={hrTab === "reviewed" ? "reviewed" : "verify"}
                  reviewer={user.name}
                  onNavigate={goHr}
                  onSubmissionChanged={handleHrSubmissionChanged}
                />
              ) : role === "HR Office" && current.id === "attendance" ? (
                <AttendanceLeave
                  key={`${hrNavKey}`}
                  employees={hrEmployees}
                  state={attendanceState}
                  setState={setAttendanceState}
                  initialTab={
                    hrTab === "concerns" || hrTab === "approved"
                      ? hrTab
                      : "attendance"
                  }
                />
              ) : role === "HR Office" && current.id === "transmittals" ? (
                <Transmittals
                  key={`${hrNavKey}`}
                  employees={hrEmployees}
                  submissions={verificationSubmissions}
                  setSubmissions={setVerificationSubmissions}
                  transmittals={transmittalRecords}
                  setTransmittals={setTransmittalRecords}
                  issuedBy={user.name}
                  onIssueTransmittal={handleIssueTransmittal}
                />
              ) : role === "HR Office" && current.id === "notifications" ? (
                <PortalNotificationsPage
                  subtitle="Supervisor-validated submissions, document verification alerts, and HR transmittal updates."
                  items={hrNotifications}
                  onMarkRead={(id) =>
                    setHrNotifications((items) =>
                      items.map((n) => (n.id === id ? { ...n, read: true } : n)),
                    )
                  }
                  onMarkAllRead={() =>
                    setHrNotifications((items) =>
                      items.map((n) => ({ ...n, read: true })),
                    )
                  }
                />
              ) : role === "Accounting" && current.id === "dashboard" ? (
                <AccountingDashboard
                  user={user.name}
                  drafts={payrollDrafts}
                  budgetDocuments={budgetDocuments}
                  dvRecords={dvRecords}
                  historicalBatches={historicalImportBatches}
                  onCreateDraft={() =>
                    openPayrollManagement(undefined, "create")
                  }
                  onPayroll={(draftId) =>
                    openPayrollManagement(
                      draftId,
                      draftId ? "detail" : undefined,
                    )
                  }
                  onComputation={(draftId) => {
                    setAccountingDraftId(draftId ?? null)
                    setPageId("computation")
                  }}
                  onApproval={openApprovalTracking}
                  onDv={openDv}
                  onReport={openReport}
                  onImport={openHistoricalImport}
                />
              ) : role === "Accounting" && current.id === "management" ? (
                <PayrollManagement
                  employees={hrEmployees}
                  attendance={attendanceState}
                  transmittals={transmittalRecords}
                  drafts={payrollDrafts}
                  setDrafts={setPayrollDrafts}
                  user={user.name}
                  onOpenComputation={openPayrollComputation}
                  initialDraftId={accountingDraftId}
                  initialScreen={accountingManagementScreen}
                />
              ) : role === "Accounting" && current.id === "computation" ? (
                <PayrollComputation
                  drafts={payrollDrafts}
                  setDrafts={setPayrollDrafts}
                  initialDraftId={accountingDraftId}
                  user={user.name}
                  onBack={(draftId) => returnToPayrollManagement(draftId)}
                  onReview={(draftId) =>
                    returnToPayrollManagement(draftId, true)
                  }
                />
              ) : role === "Accounting" && current.id === "approvals" ? (
                <ApprovalTracking
                  drafts={payrollDrafts}
                  budgetDocuments={budgetDocuments}
                  costCenterRequests={costCenterRequests}
                  onOpenCorrection={openPayrollComputation}
                  initialTab={
                    accountingApprovalContext.view === "return"
                      ? "returned"
                      : accountingApprovalContext.view === "progress"
                        ? "progress"
                        : "all"
                  }
                  initialRecordId={accountingApprovalContext.recordId}
                  initialView={accountingApprovalContext.view}
                />
              ) : role === "Accounting" && current.id === "vouchers" ? (
                <DisbursementVouchers
                  records={dvRecords}
                  setRecords={setDvRecords}
                  user={user.name}
                  initialTab={
                    accountingDvContext.view === "return"
                      ? "returned"
                      : accountingDvContext.view === "progress"
                        ? "approval"
                        : "ready"
                  }
                  initialRecordId={accountingDvContext.recordId}
                  initialView={accountingDvContext.view}
                />
              ) : role === "Accounting" && current.id === "reports" ? (
                <Reports
                  drafts={payrollDrafts}
                  dvRecords={dvRecords}
                  employees={hrEmployees}
                  historicalBatches={historicalImportBatches}
                  historicalRecords={historicalPayrollRecords}
                  initialReport={accountingReport}
                />
              ) : role === "Accounting" &&
                current.id === "historical-import" ? (
                <HistoricalImport
                  batches={historicalImportBatches}
                  setBatches={setHistoricalImportBatches}
                  records={historicalPayrollRecords}
                  setRecords={setHistoricalPayrollRecords}
                  user={user.name}
                  initialTab={accountingImportContext.tab}
                  initialBatchId={accountingImportContext.batchId}
                />
              ) : role === "Accounting" && current.id === "notifications" ? (
                <PortalNotificationsPage
                  subtitle="HR transmittals, Cost Center payroll decisions, Budget Office readiness, and Disbursement Voucher updates."
                  items={accountingNotifications}
                  onMarkRead={(id) =>
                    setAccountingNotifications((items) =>
                      items.map((n) => (n.id === id ? { ...n, read: true } : n)),
                    )
                  }
                  onMarkAllRead={() =>
                    setAccountingNotifications((items) =>
                      items.map((n) => ({ ...n, read: true })),
                    )
                  }
                />
              ) : (
                <PlannedModule
                  key={`${role}-${current.id}`}
                  title={current.label}
                  description={current.description}
                  icon={current.icon}
                />
              )}
            </div>
          </main>
          <footer className="border-t border-border/70 bg-surface/60 px-4 sm:px-6 lg:px-8 py-3 text-[11px] text-text-muted flex flex-wrap items-center justify-between gap-2 print:hidden">
            <span>
              Mindanao State University at Naawan · Automated Payroll Management System
            </span>
            <span className="font-medium">
              {portalName[role]} Portal · {user.office}
            </span>
          </footer>
        </div>
      </div>
    </div>
  )
}
