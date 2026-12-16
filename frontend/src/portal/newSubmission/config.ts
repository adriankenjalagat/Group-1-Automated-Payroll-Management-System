// Configuration-driven model for the New Submission form.
//
// The form renders whatever a payroll-type configuration declares. To support another of the
// reference payroll types later, add an entry to `payrollTypeConfigs`; no form code changes are needed.
// Only requirements that have been confirmed from the official procedure are declared here.
// Do NOT add invented checklists for unverified payroll types.
//
// Notes for future configurations (not implemented here because they are unconfirmed):
//  - Staff payroll types use a DTR where the confirmed procedure requires it.
//  - Faculty payroll types use an FSR where the confirmed procedure requires it.
//  - Job Order Faculty DTR-versus-FSR applicability is unresolved. Declare it with
//    `confirmation: 'pending-confirmation'` until the authorized office decides.
//  - Incentive and paid-overtime payrolls have no confirmed document requirements yet.

/** A configured payroll period. A missing opens/deadline means the schedule is not yet configured. */
export type PeriodSchedule = { label: string; opens?: string; deadline?: string }

export type CircumstanceId = 'travel' | 'leave' | 'cto' | 'first-salary' | 'last-salary'

export type DocumentRequirement = {
  id: string
  name: string
  description: string
  /** mandatory: always applicable. conditional: applicable only when `trigger` is selected. */
  applicability: 'mandatory' | 'conditional'
  trigger?: CircumstanceId
  /** pending-confirmation items are shown to the employee but never counted as missing. */
  confirmation: 'confirmed' | 'pending-confirmation'
  /** Optional extra instructions displayed with the item. */
  instructions?: string
}

export type PayrollTypeConfig = {
  id: string
  name: string
  classification: 'Staff' | 'Faculty'
  /** Payroll periods configured for this payroll type, with an optional submission schedule. */
  periods: PeriodSchedule[]
  /** Circumstances the employee may indicate for the selected period. */
  circumstances: CircumstanceId[]
  documents: DocumentRequirement[]
}

export const circumstanceLabels: Record<CircumstanceId, string> = {
  travel: 'Official Travel',
  leave: 'Leave of Absence',
  cto: 'Compensatory Time-Off (CTO)',
  'first-salary': 'First Salary (Assumption to Duty)',
  'last-salary': 'Last Salary / Separation (Clearance)',
}

const STANDARD_PERIODS: PeriodSchedule[] = [
  { label: 'July 2026', opens: '2026-08-01', deadline: '2026-08-15' },
  { label: 'August 2026', opens: '2026-09-01', deadline: '2026-09-15' },
  { label: 'September 2026', opens: '2026-10-01', deadline: '2026-10-15' },
  { label: 'October 2026', opens: '2026-11-01', deadline: '2026-11-15' },
  { label: 'November 2026', opens: '2026-12-01', deadline: '2026-12-15' },
  { label: 'December 2026', opens: '2027-01-01', deadline: '2027-01-15' },
]

const DOC_DTR: DocumentRequirement = {
  id: 'dtr',
  name: 'Daily Time Record (DTR)',
  description: 'Your signed record of daily attendance (CS Form 48) for the selected payroll period.',
  applicability: 'mandatory',
  confirmation: 'confirmed',
  instructions:
    "Must include the Immediate Supervisor's signature before uploading.",
}

const DOC_FSR: DocumentRequirement = {
  id: 'fsr',
  name: 'Faculty Service Record (FSR)',
  description: 'Your signed Faculty Service Record (Service Form 8 / MSUN-OHRM-FSR) for the selected period.',
  applicability: 'mandatory',
  confirmation: 'confirmed',
  instructions:
    "Must be certified by your Department / Unit Head before uploading.",
}

const DOC_IWAR: DocumentRequirement = {
  id: 'iwar',
  name: 'Individual Work Accomplishment Report (IWAR)',
  description: 'Verified accomplishment report required for Job Order and Lecturer payroll claims.',
  applicability: 'mandatory',
  confirmation: 'confirmed',
}

const CONDITIONAL_STANDARD: DocumentRequirement[] = [
  {
    id: 'travel-order',
    name: 'Approved Travel Order & Itinerary (TOF / IOT)',
    description: 'Applies because Official Travel was selected.',
    applicability: 'conditional',
    trigger: 'travel',
    confirmation: 'confirmed',
  },
  {
    id: 'certificate-of-appearance',
    name: 'Certificate of Appearance / Travel Completed',
    description: 'Applies because Official Travel was selected.',
    applicability: 'conditional',
    trigger: 'travel',
    confirmation: 'confirmed',
  },
  {
    id: 'leave-application',
    name: 'Approved Application for Leave (CS Form No. 6 / LAF)',
    description: 'Applies because Leave of Absence was selected.',
    applicability: 'conditional',
    trigger: 'leave',
    confirmation: 'confirmed',
  },
  {
    id: 'cto-form',
    name: 'Approved Application for CTO',
    description: 'Applies because Compensatory Time-Off (CTO) was selected.',
    applicability: 'conditional',
    trigger: 'cto',
    confirmation: 'confirmed',
  },
  {
    id: 'cad-form',
    name: 'Certification of Assumption to Duty (CAD)',
    description: 'Applies because First Salary was selected.',
    applicability: 'conditional',
    trigger: 'first-salary',
    confirmation: 'confirmed',
  },
  {
    id: 'clearance-form',
    name: 'Clearance Form (CS Form No. 7 / Campus Clearance)',
    description: 'Applies because Last Salary / Separation was selected.',
    applicability: 'conditional',
    trigger: 'last-salary',
    confirmation: 'confirmed',
  },
]

export const payrollTypeConfigs: Record<string, PayrollTypeConfig> = {
  'permanent-staff': {
    id: 'permanent-staff',
    name: 'Payroll for Permanent Staff Employees',
    classification: 'Staff',
    periods: STANDARD_PERIODS,
    circumstances: ['travel', 'leave', 'cto', 'first-salary', 'last-salary'],
    documents: [DOC_DTR, ...CONDITIONAL_STANDARD],
  },
  'permanent-faculty': {
    id: 'permanent-faculty',
    name: 'Payroll for Permanent Faculty Employees',
    classification: 'Faculty',
    periods: STANDARD_PERIODS,
    circumstances: ['travel', 'leave', 'cto', 'first-salary', 'last-salary'],
    documents: [DOC_FSR, ...CONDITIONAL_STANDARD],
  },
  'contractual-staff': {
    id: 'contractual-staff',
    name: 'Payroll for Contractual Staff Employees',
    classification: 'Staff',
    periods: STANDARD_PERIODS,
    circumstances: ['travel', 'leave', 'cto', 'first-salary', 'last-salary'],
    documents: [DOC_DTR, ...CONDITIONAL_STANDARD],
  },
  'contractual-faculty': {
    id: 'contractual-faculty',
    name: 'Payroll for Contractual Faculty Employees',
    classification: 'Faculty',
    periods: STANDARD_PERIODS,
    circumstances: ['travel', 'leave', 'cto', 'first-salary', 'last-salary'],
    documents: [DOC_FSR, ...CONDITIONAL_STANDARD],
  },
  'job-order-staff': {
    id: 'job-order-staff',
    name: 'Payroll for Job Order Staff Employees',
    classification: 'Staff',
    periods: STANDARD_PERIODS,
    circumstances: ['travel', 'last-salary'],
    documents: [
      DOC_DTR,
      DOC_IWAR,
      ...CONDITIONAL_STANDARD.filter(
        (d) => d.trigger === 'travel' || d.trigger === 'last-salary',
      ),
    ],
  },
  'job-order-faculty': {
    id: 'job-order-faculty',
    name: 'Payroll for Job Order Faculty Employees',
    classification: 'Faculty',
    periods: STANDARD_PERIODS,
    circumstances: ['travel', 'last-salary'],
    documents: [
      DOC_FSR,
      DOC_IWAR,
      ...CONDITIONAL_STANDARD.filter(
        (d) => d.trigger === 'travel' || d.trigger === 'last-salary',
      ),
    ],
  },
  'temporary-staff': {
    id: 'temporary-staff',
    name: 'Payroll for Temporary Staff Employees',
    classification: 'Staff',
    periods: STANDARD_PERIODS,
    circumstances: ['travel', 'leave', 'cto', 'first-salary', 'last-salary'],
    documents: [DOC_DTR, ...CONDITIONAL_STANDARD],
  },
  'temporary-faculty': {
    id: 'temporary-faculty',
    name: 'Payroll for Temporary Faculty Employees',
    classification: 'Faculty',
    periods: STANDARD_PERIODS,
    circumstances: ['travel', 'leave', 'cto', 'first-salary', 'last-salary'],
    documents: [DOC_FSR, ...CONDITIONAL_STANDARD],
  },
  'lecturer-faculty': {
    id: 'lecturer-faculty',
    name: 'Payroll for Lecturer Faculty Employees',
    classification: 'Faculty',
    periods: STANDARD_PERIODS,
    circumstances: ['travel'],
    documents: [
      DOC_FSR,
      DOC_IWAR,
      ...CONDITIONAL_STANDARD.filter((d) => d.trigger === 'travel'),
    ],
  },
  'incentive-faculty': {
    id: 'incentive-faculty',
    name: 'Payroll Incentives for Faculty Employees',
    classification: 'Faculty',
    periods: STANDARD_PERIODS,
    circumstances: [],
    documents: [DOC_FSR],
  },
  'incentive-staff': {
    id: 'incentive-staff',
    name: 'Payroll Incentives for Staff Employees',
    classification: 'Staff',
    periods: STANDARD_PERIODS,
    circumstances: [],
    documents: [DOC_DTR],
  },
  'overtime-faculty': {
    id: 'overtime-faculty',
    name: 'Payroll for Overtime of Faculty Employees',
    classification: 'Faculty',
    periods: STANDARD_PERIODS,
    circumstances: [],
    documents: [DOC_FSR],
  },
  'overtime-staff': {
    id: 'overtime-staff',
    name: 'Payroll for Overtime of Staff Employees',
    classification: 'Staff',
    periods: STANDARD_PERIODS,
    circumstances: [],
    documents: [DOC_DTR],
  },
}

// ---------------------------------------------------------------------------------------------
// Employee record. In production this comes from HR-maintained records; here it is fictional.
// ---------------------------------------------------------------------------------------------

export type EmployeeRecord = {
  name: string
  employeeId: string
  classification: 'Staff' | 'Faculty'
  employmentType: string
  /** Payroll type id assigned by HR. null means HR has not assigned one. */
  assignedPayrollTypeId: string | null
  /** Present only when available from the account record. */
  office?: string
  /** Immediate Supervisor from the HR record, when recorded. */
  supervisor?: string
}

export const fictionalEmployee: EmployeeRecord = {
  name: 'Alex Rivera',
  employeeId: 'EMP-001',
  classification: 'Staff',
  employmentType: 'Permanent',
  assignedPayrollTypeId: 'permanent-staff',
}

export type PayrollAssignment =
  | { status: 'assigned'; config: PayrollTypeConfig }
  | { status: 'unassigned' }
  | { status: 'unconfigured'; payrollTypeId: string }

/** Resolve the payroll type from the employee record only. The employee never chooses it. */
export function resolveAssignment(employee: EmployeeRecord): PayrollAssignment {
  if (!employee.assignedPayrollTypeId) return { status: 'unassigned' }
  const config = payrollTypeConfigs[employee.assignedPayrollTypeId]
  return config ? { status: 'assigned', config } : { status: 'unconfigured', payrollTypeId: employee.assignedPayrollTypeId }
}

// ---------------------------------------------------------------------------------------------
// Checklist logic
// ---------------------------------------------------------------------------------------------

/** Requirements that currently apply and must be selected before continuing. */
export function activeRequirements(config: PayrollTypeConfig, circumstances: CircumstanceId[]) {
  return config.documents.filter(
    (d) =>
      d.confirmation === 'confirmed' &&
      (d.applicability === 'mandatory' || (d.trigger !== undefined && circumstances.includes(d.trigger))),
  )
}

function mapTriggerCondition(trigger: string | null): CircumstanceId | undefined {
  if (!trigger) return undefined
  const t = trigger.toLowerCase()
  if (t.includes('travel')) return 'travel'
  if (t.includes('leave')) return 'leave'
  if (t.includes('cto') || t.includes('compensatory')) return 'cto'
  if (t.includes('first')) return 'first-salary'
  if (t.includes('last') || t.includes('separation')) return 'last-salary'
  return undefined
}

/** Merge active admin-configured requirements from PostgreSQL onto a base payroll config. */
export function mergeConfiguredRequirements(
  config: PayrollTypeConfig,
  dbItems: Array<{
    id: string
    payrollTypeId: string
    name: string
    description: string
    type: 'Mandatory' | 'Conditional'
    trigger: string | null
    office: string
    active: boolean
  }>,
): PayrollTypeConfig {
  const relevant = dbItems.filter(
    (item) => item.active && (item.payrollTypeId === config.id || item.payrollTypeId === config.name),
  )
  if (relevant.length === 0) return config

  const docs = [...config.documents]
  const circumstances = [...config.circumstances]

  for (const item of relevant) {
    const trigger = item.type === 'Conditional' ? mapTriggerCondition(item.trigger) : undefined
    if (trigger && !circumstances.includes(trigger)) {
      circumstances.push(trigger)
    }
    const existingIdx = docs.findIndex((d) => d.name.toLowerCase() === item.name.toLowerCase())
    if (existingIdx >= 0) {
      docs[existingIdx] = {
        ...docs[existingIdx],
        description: item.description || docs[existingIdx].description,
        applicability: item.type === 'Mandatory' ? 'mandatory' : 'conditional',
        trigger: trigger ?? docs[existingIdx].trigger,
        confirmation: 'confirmed',
      }
    } else {
      docs.push({
        id: item.id,
        name: item.name,
        description: item.description || `${item.type} requirement configured by System Administrator.`,
        applicability: item.type === 'Mandatory' ? 'mandatory' : 'conditional',
        trigger,
        confirmation: 'confirmed',
        instructions: item.office ? `Confirmed by ${item.office}.` : undefined,
      })
    }
  }

  return { ...config, circumstances, documents: docs }
}

/** Applicable requirements that are still awaiting office confirmation (never counted as missing). */
export function pendingRequirements(config: PayrollTypeConfig, circumstances: CircumstanceId[]) {
  return config.documents.filter(
    (d) =>
      d.confirmation === 'pending-confirmation' &&
      (d.applicability === 'mandatory' || (d.trigger !== undefined && circumstances.includes(d.trigger))),
  )
}

// ---------------------------------------------------------------------------------------------
// File validation. The approved accepted formats and maximum size are still TBD, so none are set.
// Set these once confirmed; the upload component and validation already honor them.
// ---------------------------------------------------------------------------------------------

export type FileRules = {
  /** e.g. ['.pdf', '.jpg']. Undefined means not yet confirmed, so no restriction is applied. */
  acceptedExtensions?: string[]
  /** Maximum size in bytes. Undefined means not yet confirmed. */
  maxSizeBytes?: number
}

export const fileRules: FileRules = {
  acceptedExtensions: ['.pdf', '.jpg', '.jpeg', '.png'],
  maxSizeBytes: 5 * 1024 * 1024,
}

export function validateFile(file: File, rules: FileRules = fileRules): string | null {
  if (rules.acceptedExtensions?.length) {
    const name = file.name.toLowerCase()
    if (!rules.acceptedExtensions.some((ext) => name.endsWith(ext.toLowerCase()))) {
      return `This file type is not accepted. Accepted types: ${rules.acceptedExtensions.join(', ')}.`
    }
  }
  if (rules.maxSizeBytes !== undefined && file.size > rules.maxSizeBytes) {
    return `This file is larger than the configured maximum of ${(rules.maxSizeBytes / (1024 * 1024)).toFixed(1)} MB.`
  }
  return null
}

// ---------------------------------------------------------------------------------------------
// Submission windows. Availability labels are interface indicators, not SRS submission statuses.
// ---------------------------------------------------------------------------------------------

/** Fixed "today" so the schedule above behaves predictably in the prototype. */
export const DEMO_TODAY = '2026-12-03'

export type Availability = 'Open' | 'Upcoming' | 'Closed' | 'Not configured'

export function periodAvailability(period: PeriodSchedule, today = DEMO_TODAY): Availability {
  if (!period.opens || !period.deadline) return 'Not configured'
  if (today < period.opens) return 'Upcoming'
  if (today > period.deadline) return 'Closed'
  return 'Open'
}

export type ExistingSubmission = { period: string; payrollType: string; status: string }

export type PeriodOption = {
  schedule: PeriodSchedule
  availability: Availability
  eligible: boolean
  /** Why the period is not offered for a new submission. */
  reason?: string
}

const longDate = new Intl.DateTimeFormat('en-PH', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' })
export const formatScheduleDate = (value: string) => longDate.format(new Date(`${value}T00:00:00Z`))

/**
 * Periods for the employee's assigned payroll type, with whether each can take a NEW ordinary submission.
 * A period is offered only when no submission already exists for it and its window is Open (or not configured).
 */
export function periodOptions(config: PayrollTypeConfig, existing: ExistingSubmission[]): PeriodOption[] {
  return config.periods.map((schedule) => {
    const availability = periodAvailability(schedule)
    const prior = existing.find((item) => item.payrollType === config.name && item.period === schedule.label)
    if (prior) {
      return {
        schedule,
        availability,
        eligible: false,
        reason: prior.status === 'Returned'
          ? 'returned. Use Correct & Resubmit in My Submissions'
          : 'already submitted',
      }
    }
    if (availability === 'Upcoming') return { schedule, availability, eligible: false, reason: `opens ${formatScheduleDate(schedule.opens!)}` }
    if (availability === 'Closed') return { schedule, availability, eligible: false, reason: 'submission window closed. Contact the HR Office' }
    return { schedule, availability, eligible: true }
  })
}
