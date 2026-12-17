import { pool } from '../../config/db'

export interface PayslipLineItem {
  name: string
  amount: number
}

export interface PayslipRecord {
  id: string
  payrollId: number
  employeeId: string
  employeeNo?: string
  employeeName?: string
  department?: string
  payrollType: string
  payrollTitle?: string
  period: string
  periodKey: string
  payBasis: 'Monthly' | 'Daily' | 'Hourly'
  releaseStatus: 'Released'
  status: string
  releaseDate: string
  releasedAt?: string
  earnings: PayslipLineItem[]
  grossPay: number
  deductions: PayslipLineItem[]
  totalDeductions: number
  netPay: number
  breakdown?: any
  createdAt?: string
}

const MONTH_INDEX: Record<string, string> = {
  january: '01',
  february: '02',
  march: '03',
  april: '04',
  may: '05',
  june: '06',
  july: '07',
  august: '08',
  september: '09',
  october: '10',
  november: '11',
  december: '12',
}

function derivePeriodKey(period?: string, fallbackIso?: string): string {
  const text = (period || '').trim()
  const yearMatch = text.match(/\b(20\d{2})\b/)
  const year = yearMatch ? yearMatch[1] : (fallbackIso || new Date().toISOString()).slice(0, 4)
  const lower = text.toLowerCase()
  for (const [name, mm] of Object.entries(MONTH_INDEX)) {
    if (lower.includes(name)) return `${year}-${mm}`
  }
  const isoMatch = text.match(/(20\d{2})-(\d{2})/)
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}`
  return `${year}-${(fallbackIso || new Date().toISOString()).slice(5, 7)}`
}

function roundMoney(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100
}

function buildEarningsFromBreakdown(breakdown: any, grossPay: number, basicPayFallback?: number): PayslipLineItem[] {
  const items: PayslipLineItem[] = []
  const basic = Number(basicPayFallback ?? breakdown?.basicPay ?? 0)
  const pera = Number(breakdown?.peraAllowance ?? 0)
  const allowances = Number(breakdown?.allowances ?? 0)
  if (basic > 0) items.push({ name: 'Basic Salary', amount: roundMoney(basic) })
  if (pera > 0) items.push({ name: 'PERA Allowance', amount: roundMoney(pera) })
  const otherAllow = roundMoney(allowances - pera)
  if (otherAllow > 0) items.push({ name: 'Other Allowances & Adjustments', amount: otherAllow })
  if (items.length === 0) {
    items.push({ name: 'Recorded Earnings', amount: roundMoney(grossPay) })
  }
  return items
}

function buildDeductionsFromBreakdown(breakdown: any, totalDeductions: number): PayslipLineItem[] {
  const items: PayslipLineItem[] = []
  const mand = breakdown?.mandatoryDeductions
  if (mand && typeof mand === 'object') {
    if (Number(mand.gsis) > 0) items.push({ name: 'GSIS Life & Retirement Premium', amount: roundMoney(mand.gsis) })
    if (Number(mand.philHealth) > 0) items.push({ name: 'PhilHealth Contribution', amount: roundMoney(mand.philHealth) })
    if (Number(mand.pagIbig) > 0) items.push({ name: 'Pag-IBIG HDMF Contribution', amount: roundMoney(mand.pagIbig) })
    if (Number(mand.withholdingTax) > 0) items.push({ name: 'BIR Withholding Tax', amount: roundMoney(mand.withholdingTax) })
  }
  const att = Number(breakdown?.attendanceDeductions?.totalAttendanceDeductions ?? 0)
  if (att > 0) items.push({ name: 'Attendance / Tardiness Deduction', amount: roundMoney(att) })
  if (Array.isArray(breakdown?.otherDeductions)) {
    for (const d of breakdown.otherDeductions) {
      if (Number(d?.amount) > 0) {
        items.push({ name: d.name || 'Other Deduction', amount: roundMoney(d.amount) })
      }
    }
  }
  if (items.length === 0 && totalDeductions > 0) {
    items.push({ name: 'Standard Payroll Deductions', amount: roundMoney(totalDeductions) })
  }
  return items
}

const PAYSLIP_SELECT_SQL = `
  SELECT
    ps.id,
    ps.payroll_id,
    ps.published_at,
    ps.viewed_at,
    p.gross_pay,
    p.total_deductions AS deductions,
    p.net_pay,
    p.late_undertime_deduction,
    p.breakdown,
    e.id AS employee_db_id,
    e.employee_no,
    TRIM(CONCAT_WS(' ', e.first_name, e.middle_name, e.last_name)) AS full_name,
    o.name AS department,
    p.period_label AS period,
    p.employment_type AS payroll_title,
    a.daily_rate,
    a.hourly_rate
  FROM payslips ps
  JOIN payrolls p ON p.id = ps.payroll_id
  JOIN appointments a ON a.id = p.appointment_id
  JOIN employees e ON e.id = a.employee_id
  JOIN offices o ON o.id = a.office_id
`

function expandPayslipRows(row: any): PayslipRecord[] {
  const publishedIso = row.published_at ? new Date(row.published_at).toISOString() : new Date().toISOString()
  const releaseDate = publishedIso.slice(0, 10)
  const breakdown = row.breakdown && typeof row.breakdown === 'object' ? row.breakdown : {}
  const draftMeta = breakdown.draftMeta && typeof breakdown.draftMeta === 'object' ? breakdown.draftMeta : {}
  const payrollId = Number(row.payroll_id)
  const payrollType = draftMeta.payrollTypeName || row.payroll_title || 'Regular Monthly Payroll'
  const period = row.period || 'November 2026'
  const periodKey = derivePeriodKey(period, publishedIso)
  const defaultBasis: 'Monthly' | 'Daily' | 'Hourly' = row.daily_rate
    ? 'Daily'
    : row.hourly_rate
      ? 'Hourly'
      : 'Monthly'

  // If the payroll batch contains explicit employee rows in draftMeta.rows, emit an itemized payslip per included employee
  if (Array.isArray(draftMeta.rows) && draftMeta.rows.length > 0) {
    return draftMeta.rows.map((empRow: any) => {
      const empId = String(empRow.employeeId || row.employee_no || row.employee_db_id)
      const basic = roundMoney(Number(empRow.basicPay ?? 0))
      const adjustments: PayslipLineItem[] = Array.isArray(empRow.adjustments)
        ? empRow.adjustments
            .filter((a: any) => Number(a?.amount) > 0)
            .map((a: any) => ({ name: a.name || 'Adjustment', amount: roundMoney(a.amount) }))
        : []
      const earnings: PayslipLineItem[] = []
      if (basic > 0) earnings.push({ name: 'Basic Pay', amount: basic })
      earnings.push(...adjustments)
      const computedGross = roundMoney(earnings.reduce((s, e) => s + e.amount, 0))
      const grossPay = computedGross > 0 ? computedGross : roundMoney(parseFloat(row.gross_pay) || 0)
      if (earnings.length === 0) earnings.push({ name: 'Basic Pay', amount: grossPay })

      const deductions: PayslipLineItem[] = Array.isArray(empRow.deductions)
        ? empRow.deductions
            .filter((d: any) => Number(d?.amount) > 0)
            .map((d: any) => ({ name: d.name || 'Deduction', amount: roundMoney(d.amount) }))
        : []
      const totalDeductions = roundMoney(deductions.reduce((s, d) => s + d.amount, 0))
      const netPay = roundMoney(Math.max(0, grossPay - totalDeductions))
      const basis: 'Monthly' | 'Daily' | 'Hourly' =
        empRow.payBasis === 'Daily' || empRow.payBasis === 'Hourly' ? empRow.payBasis : defaultBasis

      return {
        id: `PAY-DB-${payrollId}-${empId}-PAYSLIP`,
        payrollId,
        employeeId: empId,
        employeeNo: empId,
        employeeName: empRow.employeeName || row.full_name,
        department: empRow.office || row.department,
        payrollType,
        payrollTitle: payrollType,
        period,
        periodKey,
        payBasis: basis,
        releaseStatus: 'Released',
        status: 'Released',
        releaseDate,
        releasedAt: publishedIso,
        earnings,
        grossPay,
        deductions,
        totalDeductions,
        netPay,
        createdAt: publishedIso,
      }
    })
  }

  const grossPay = roundMoney(parseFloat(row.gross_pay) || 0)
  const totalDeductions = roundMoney(parseFloat(row.deductions) || 0)
  const netPay = roundMoney(parseFloat(row.net_pay) || Math.max(0, grossPay - totalDeductions))
  const empId = String(row.employee_no || row.employee_db_id)

  return [
    {
      id: `PAY-DB-${payrollId}-${empId}-PAYSLIP`,
      payrollId,
      employeeId: empId,
      employeeNo: empId,
      employeeName: row.full_name,
      department: row.department,
      payrollType,
      payrollTitle: payrollType,
      period,
      periodKey,
      payBasis: defaultBasis,
      releaseStatus: 'Released',
      status: 'Released',
      releaseDate,
      releasedAt: publishedIso,
      earnings: buildEarningsFromBreakdown(breakdown, grossPay),
      grossPay,
      deductions: buildDeductionsFromBreakdown(breakdown, totalDeductions),
      totalDeductions,
      netPay,
      createdAt: publishedIso,
    },
  ]
}

async function resolveTargetEmployeeIdentifiers(employeeIdOrUsername: string): Promise<Set<string>> {
  const clean = employeeIdOrUsername.trim()
  const ids = new Set<string>([clean.toLowerCase()])
  const res = await pool.query(
    `SELECT e.id, e.employee_no, u.username
     FROM employees e
     LEFT JOIN users u ON u.employee_id = e.id
     WHERE LOWER(e.employee_no) = LOWER($1)
        OR (e.id::text = $1 AND $1 ~ '^[0-9]+$')
        OR LOWER(u.username) = LOWER($1)
     LIMIT 1`,
    [clean],
  )
  if (res.rows.length > 0) {
    const r = res.rows[0]
    if (r.id) ids.add(String(r.id).toLowerCase())
    if (r.employee_no) ids.add(String(r.employee_no).toLowerCase())
    if (r.username) ids.add(String(r.username).toLowerCase())
  }
  return ids
}

export const payslipsService = {
  async findAll(options: {
    employeeId?: string
    releasedOnly?: boolean
    period?: string
  }): Promise<PayslipRecord[]> {
    let queryText = PAYSLIP_SELECT_SQL
    const params: any[] = []
    if (options.period) {
      queryText += ` WHERE LOWER(p.period_label) = LOWER($1)`
      params.push(options.period.trim())
    }
    queryText += ` ORDER BY ps.id DESC`

    const res = await pool.query(queryText, params)
    const expanded = res.rows.flatMap(expandPayslipRows)

    if (options.employeeId) {
      const targetIds = await resolveTargetEmployeeIdentifiers(options.employeeId)
      return expanded.filter(
        (rec) =>
          targetIds.has(String(rec.employeeId).toLowerCase()) ||
          (rec.employeeNo ? targetIds.has(String(rec.employeeNo).toLowerCase()) : false),
      )
    }

    return expanded
  },

  async findByEmployee(employeeIdOrNo: string, releasedOnly = true): Promise<PayslipRecord[]> {
    return payslipsService.findAll({ employeeId: employeeIdOrNo, releasedOnly })
  },

  async findById(id: number): Promise<PayslipRecord | undefined> {
    const res = await pool.query(`${PAYSLIP_SELECT_SQL} WHERE ps.id = $1 LIMIT 1`, [id])
    if (res.rows.length === 0) return undefined
    return expandPayslipRows(res.rows[0])[0]
  },

  async getDeductionReport(period?: string): Promise<any> {
    const records = await payslipsService.findAll({ releasedOnly: false, period })
    const totalDeductions = roundMoney(records.reduce((s, r) => s + r.totalDeductions, 0))

    return {
      period: period || 'All Periods',
      generatedAt: new Date().toISOString(),
      summary: {
        totalGsis: 0,
        totalPhilHealth: 0,
        totalPagIbig: 0,
        totalWithholdingTax: 0,
        totalAttendanceDeductions: 0,
        totalOtherDeductions: 0,
        grandTotalDeductions: totalDeductions,
      },
      rows: records.map((r) => ({
        employeeNo: r.employeeNo || r.employeeId,
        employeeName: r.employeeName,
        department: r.department,
        period: r.period,
        totalDeductions: r.totalDeductions,
      })),
    }
  },

  async getPayrollRegister(period?: string): Promise<any> {
    const records = await payslipsService.findAll({ releasedOnly: false, period })
    const totalGross = roundMoney(records.reduce((s, r) => s + r.grossPay, 0))
    const totalDeductions = roundMoney(records.reduce((s, r) => s + r.totalDeductions, 0))
    const totalNet = roundMoney(records.reduce((s, r) => s + r.netPay, 0))

    return {
      period: period || 'November 2026',
      generatedAt: new Date().toISOString(),
      institution: 'Mindanao State University at Naawan',
      totalEmployees: records.length,
      totalGross,
      totalDeductions,
      totalNet,
      records,
    }
  },
}
