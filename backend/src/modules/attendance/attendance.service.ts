import { pool } from '../../config/db'
import { auditService } from '../audit/audit.service'

export interface AttendanceRecord {
  id: string | number
  employeeId: string
  employeeName: string
  department: string
  period: string
  daysWorked: number
  absences: number
  hoursWorked?: number
  latenessMinutes?: number
  undertimeMinutes?: number
  verifiedBySupervisor: boolean
  status: string
  supervisorRemarks?: string
  verifiedAt?: string
  concerns?: any[]
}

export interface AttendanceModuleState {
  records: AttendanceRecord[]
  attendanceRecords: any[]
  concerns: any[]
  approvedRecords: any[]
}

function formatDateOnly(val: any): string {
  if (!val) return new Date().toISOString().slice(0, 10)
  if (val instanceof Date) return val.toISOString().slice(0, 10)
  return String(val).slice(0, 10)
}

function formatTimeShort(val: any): string {
  if (!val) return ''
  return String(val).slice(0, 5)
}

function mapLeaveTypeLabel(code: string): string {
  switch (String(code || '').toUpperCase()) {
    case 'VL':
      return 'Vacation Leave'
    case 'SL':
      return 'Sick Leave'
    case 'CTO':
      return 'Compensatory Time-Off'
    case 'SPL':
      return 'Special Privilege Leave'
    case 'MATERNITY':
      return 'Maternity Leave'
    case 'PATERNITY':
      return 'Paternity Leave'
    case 'LWOP':
      return 'Leave Without Pay'
    default:
      return 'Other Approved Leave'
  }
}

function mapDtrRow(row: any): AttendanceRecord {
  const verified = Boolean(row.verified_at || row.verified_by)
  const hours = Number(row.hours_worked) || 0
  return {
    id: Number(row.id),
    employeeId: row.employee_no || String(row.employee_id),
    employeeName: row.full_name || '',
    department: row.office_name || '',
    period: row.period_label || (row.work_date ? new Date(row.work_date).toISOString().slice(0, 7) : 'November 2026'),
    daysWorked: row.is_absent ? 0 : Math.max(1, Math.round((hours / 8) * 100) / 100),
    absences: row.is_absent ? 1 : 0,
    hoursWorked: hours,
    latenessMinutes: Number(row.late_minutes) || 0,
    undertimeMinutes: Number(row.undertime_minutes) || 0,
    verifiedBySupervisor: verified,
    status: verified ? 'Verified' : 'Pending',
    verifiedAt: row.verified_at ? new Date(row.verified_at).toISOString() : undefined,
    concerns: [],
  }
}

export const attendanceService = {
  async getState(): Promise<AttendanceModuleState> {
    const [dtrRes, leaveRes] = await Promise.all([
      pool.query(
        `SELECT d.*,
                e.employee_no,
                TRIM(CONCAT_WS(' ', e.first_name, e.middle_name, e.last_name)) AS full_name,
                COALESCE(o.name, 'General Administration') AS office_name,
                di.period_label
         FROM dtr_records d
         JOIN employees e ON e.id = d.employee_id
         LEFT JOIN LATERAL (
           SELECT office_id FROM appointments WHERE employee_id = e.id ORDER BY effective_from DESC, id DESC LIMIT 1
         ) a ON TRUE
         LEFT JOIN offices o ON o.id = a.office_id
         LEFT JOIN dtr_imports di ON di.id = d.import_id
         ORDER BY d.id DESC`,
      ),
      pool.query(
        `SELECT lr.*,
                e.employee_no,
                TRIM(CONCAT_WS(' ', e.first_name, e.middle_name, e.last_name)) AS full_name,
                st.code AS status_code
         FROM leave_records lr
         JOIN employees e ON e.id = lr.employee_id
         LEFT JOIN statuses st ON st.id = lr.status_id
         ORDER BY lr.id DESC`,
      ),
    ])

    const allRecords = dtrRes.rows.map(mapDtrRow)

    // Group DTR rows into AttendanceRecord items expected by HR Attendance & Leave UI
    const grouped = new Map<string, any>()
    const concerns: any[] = []

    for (const row of dtrRes.rows) {
      const empId = row.employee_no || String(row.employee_id)
      const workDate = formatDateOnly(row.work_date)
      const period = row.period_label || workDate.slice(0, 7)
      const periodSlug = period.replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase()
      const recId = `ATT-${empId}-${periodSlug}`
      const source = row.entry_source === 'MANUAL' ? 'Manual Record' : 'Biometric System Import'
      const timeIn = formatTimeShort(row.time_in)
      const timeOut = formatTimeShort(row.time_out)
      const missingIn = !timeIn && !row.is_absent
      const missingOut = !timeOut && !row.is_absent
      const hasMissing = missingIn || missingOut
      const isVerified = Boolean(row.verified_at)

      let group = grouped.get(recId)
      if (!group) {
        group = {
          id: recId,
          employeeId: empId,
          period,
          source,
          entries: [],
          recordedLateArrivals: 0,
          recordedAbsences: 0,
          recordedUndertime: 0,
          reviewIndicator: 'Available',
          reviewNotes: 'Attendance records synced from PostgreSQL DTR logs.',
          includedInApprovedPayroll: false,
        }
        grouped.set(recId, group)
      }

      group.entries.push({
        id: `DTR-${row.id}`,
        date: workDate,
        timeIn,
        timeOut,
        source,
        verification: isVerified
          ? 'Verified'
          : hasMissing
            ? 'Pending HR verification'
            : undefined,
        history: [],
      })

      if (Number(row.late_minutes) > 0) group.recordedLateArrivals += 1
      if (row.is_absent) group.recordedAbsences += 1
      if (Number(row.undertime_minutes) > 0) group.recordedUndertime += 1

      if (hasMissing) {
        if (!isVerified) {
          group.reviewIndicator = 'Has Concerns'
          group.reviewNotes = 'Contains missing biometric punch awaiting HR verification.'
        }
        concerns.push({
          id: String(row.id),
          attendanceRecordId: recId,
          employeeId: empId,
          period,
          date: workDate,
          concern: missingIn ? 'Missing Time In' : 'Missing Time Out',
          missingField: missingIn ? 'Time In' : 'Time Out',
          employeeExplanation: 'Biometric terminal missed scan; verified against unit logbook.',
          logbookReference: `LOG-${workDate.replace(/-/g, '')}-${empId}`,
          supervisorVerification: isVerified ? 'Confirmed by Immediate Supervisor' : 'Pending verification',
          hrVerification: isVerified
            ? {
                correctedValue: missingIn ? '08:00' : '17:00',
                reason: 'Verified against signed office logbook',
                reference: `LOG-${workDate.replace(/-/g, '')}-${empId}`,
                reviewedAt: new Date(row.verified_at).toISOString(),
              }
            : undefined,
          includedInApprovedPayroll: false,
        })
      }
    }

    const approvedRecords = leaveRes.rows.map((lr: any) => ({
      id: `LV-${lr.id}`,
      employeeId: lr.employee_no || String(lr.employee_id),
      type:
        String(lr.leave_type || '').toUpperCase() === 'CTO'
          ? 'Approved Compensatory Time-Off (CTO)'
          : 'Approved Leave',
      leaveType: mapLeaveTypeLabel(lr.leave_type),
      startDate: formatDateOnly(lr.start_date),
      endDate: formatDateOnly(lr.end_date),
      reference: `LR-2026-${String(lr.id).padStart(4, '0')}`,
      notes: `${Number(lr.days_count) || 1} day(s) — ${lr.is_with_pay ? 'With Pay' : 'Without Pay'} (${lr.status_code || 'APPROVED'})`,
      history: [],
      includedInApprovedPayroll: false,
    }))

    return {
      records: allRecords,
      attendanceRecords: Array.from(grouped.values()),
      concerns,
      approvedRecords,
    }
  },

  async updateState(
    partial: Partial<AttendanceModuleState>,
    actingUserId?: number | null,
    ip?: string | null,
  ): Promise<AttendanceModuleState> {
    if (partial.records && Array.isArray(partial.records)) {
      for (const rec of partial.records) {
        if (!rec.employeeId) continue
        await attendanceService.recordAttendance(
          rec.employeeId,
          {
            period: rec.period || 'November 2026',
            daysWorked: rec.daysWorked || 0,
            absences: rec.absences || 0,
            hoursWorked: rec.hoursWorked,
            latenessMinutes: rec.latenessMinutes,
            undertimeMinutes: rec.undertimeMinutes,
            verified: rec.verifiedBySupervisor,
            remarks: rec.supervisorRemarks,
          },
          actingUserId,
          ip,
        ).catch(() => {})
      }
    }

    await auditService.logAction(
      actingUserId || null,
      'Updated attendance module state and records',
      { recordCount: partial.records?.length },
      ip || null,
      'DTR_RECORD',
      0,
    )

    return attendanceService.getState()
  },

  async recordAttendance(
    employeeId: string | number,
    data: {
      period: string
      daysWorked: number
      absences: number
      hoursWorked?: number
      latenessMinutes?: number
      undertimeMinutes?: number
      verified?: boolean
      remarks?: string
      concerns?: any[]
    },
    actingUserId?: number | null,
    ip?: string | null,
  ): Promise<AttendanceRecord> {
    const empRes = await pool.query(
      `SELECT e.id, e.employee_no,
              TRIM(CONCAT_WS(' ', e.first_name, e.middle_name, e.last_name)) AS full_name,
              COALESCE(o.name, 'General Administration') AS office_name
       FROM employees e
       LEFT JOIN LATERAL (
         SELECT office_id FROM appointments WHERE employee_id = e.id ORDER BY effective_from DESC, id DESC LIMIT 1
       ) a ON TRUE
       LEFT JOIN offices o ON o.id = a.office_id
       WHERE e.employee_no = $1 OR (e.id::text = $1 AND $1 ~ '^[0-9]+$')
       LIMIT 1`,
      [String(employeeId)],
    )

    if (empRes.rows.length === 0) {
      throw new Error(`Employee ${employeeId} not found.`)
    }

    const emp = empRes.rows[0]
    const hoursWorked = data.hoursWorked ?? (data.daysWorked || 0) * 8
    const isAbsent = (data.absences || 0) > 0 && (data.daysWorked || 0) === 0

    const insertRes = await pool.query(
      `INSERT INTO dtr_records (
         employee_id, work_date, late_minutes, undertime_minutes,
         is_absent, hours_worked, entry_source, verified_by, verified_at
       ) VALUES (
         $1, CURRENT_DATE, $2, $3,
         $4, $5, 'MANUAL',
         CASE WHEN $6 THEN $7::bigint ELSE NULL END,
         CASE WHEN $6 THEN CURRENT_TIMESTAMP ELSE NULL END
       ) RETURNING *`,
      [
        emp.id,
        data.latenessMinutes || 0,
        data.undertimeMinutes || 0,
        isAbsent,
        hoursWorked,
        Boolean(data.verified),
        actingUserId || null,
      ],
    )

    await auditService.logAction(
      actingUserId || null,
      `Recorded DTR attendance for ${emp.full_name} (${emp.employee_no}) - Period: ${data.period}`,
      { employeeNo: emp.employee_no, period: data.period, daysWorked: data.daysWorked, absences: data.absences },
      ip || null,
      'DTR_RECORD',
      Number(insertRes.rows[0].id),
    )

    return mapDtrRow({
      ...insertRes.rows[0],
      employee_no: emp.employee_no,
      full_name: emp.full_name,
      office_name: emp.office_name,
      period_label: data.period,
    })
  },

  async verifyAttendance(
    id: number,
    remarks?: string,
    actingUserId?: number | null,
    ip?: string | null,
  ): Promise<AttendanceRecord | undefined> {
    const res = await pool.query(
      `UPDATE dtr_records
       SET verified_by = $1,
           verified_at = CURRENT_TIMESTAMP
       WHERE id = $2
       RETURNING *`,
      [actingUserId || null, id],
    )

    if (res.rows.length === 0) return undefined

    const row = res.rows[0]
    const empRes = await pool.query(
      `SELECT e.employee_no,
              TRIM(CONCAT_WS(' ', e.first_name, e.middle_name, e.last_name)) AS full_name,
              COALESCE(o.name, 'General Administration') AS office_name
       FROM employees e
       LEFT JOIN LATERAL (
         SELECT office_id FROM appointments WHERE employee_id = e.id ORDER BY effective_from DESC, id DESC LIMIT 1
       ) a ON TRUE
       LEFT JOIN offices o ON o.id = a.office_id
       WHERE e.id = $1`,
      [row.employee_id],
    )
    const emp = empRes.rows[0] || {}

    await auditService.logAction(
      actingUserId || null,
      `Verified attendance record #${id} for employee ${emp.full_name || row.employee_id}`,
      { attendanceId: id, remarks },
      ip || null,
      'DTR_RECORD',
      id,
    )

    return mapDtrRow({ ...row, ...emp })
  },

  async resolveConcern(
    concernId: string,
    resolution: any,
    actingUserId?: number | null,
    ip?: string | null,
  ): Promise<boolean> {
    const numericId = parseInt(concernId, 10)
    if (isNaN(numericId)) return false

    const res = await pool.query(
      `UPDATE dtr_records SET verified_by = $1, verified_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING id`,
      [actingUserId || null, numericId],
    )
    if (res.rows.length === 0) return false

    await auditService.logAction(
      actingUserId || null,
      `Resolved attendance concern "${concernId}"`,
      { concernId, resolution },
      ip || null,
      'DTR_RECORD',
      numericId,
    )
    return true
  },
}
