import fs from 'fs'
import path from 'path'
import { pool } from '../../config/db'
import { storageConfig } from '../../config/storage'
import { auditService } from '../audit/audit.service'

interface StoredFileBlob {
  mimeType: string
  base64: string
  sizeBytes: number
}

function guessMimeType(filename: string): string {
  const ext = path.extname(filename).toLowerCase()
  if (ext === '.pdf') return 'application/pdf'
  if (ext === '.png') return 'image/png'
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg'
  return 'application/octet-stream'
}

function readUploadedFileBlob(filename?: string | null): StoredFileBlob | null {
  if (!filename) return null
  const safeName = path.basename(filename)
  if (!safeName) return null
  const uploadRoot = path.resolve(storageConfig.uploadDir)
  const fullPath = path.resolve(uploadRoot, safeName)
  if (!fullPath.startsWith(uploadRoot)) return null
  if (!fs.existsSync(fullPath)) return null
  try {
    const buf = fs.readFileSync(fullPath)
    if (buf.length === 0 || buf.length > storageConfig.maxFileSizeBytes) return null
    return {
      mimeType: guessMimeType(safeName),
      base64: buf.toString('base64'),
      sizeBytes: buf.length,
    }
  } catch (err) {
    console.warn('[attachmentsService] Could not persist uploaded file blob to DB:', safeName, err)
    return null
  }
}

export type SubmissionStatus =
  | 'Submitted'
  | 'Incomplete'
  | 'Late'
  | 'Returned'
  | 'Validated'
  | 'Verified'
  | 'Transmitted'

export interface DocumentVersion {
  version: number
  submittedOn: string
  files: string[]
}

export interface VerificationAttachment {
  requirementId: string
  filename: string
  storedFilename?: string
  originalName?: string
  documentType: string
  available: boolean
  previewAvailable: boolean
  uploadedAt?: string
}

export interface SubmissionTransmittalInfo {
  id: string
  issuedAt: string
  issuedBy: string
  receivingOffice?: string
  payrollTypeId: string
  payrollTypeName: string
  payrollPeriod: string
  fund: string
}

export interface SubmissionRecord {
  id: string
  employeeId: string
  employeeName?: string
  submittedByUserId?: number
  payrollType: string
  period: string
  submittedOn: string
  status: SubmissionStatus
  remark?: string
  returnInfo?: {
    by: string
    at: string
    remarks: string
    affected?: string
  }
  transmittal?: SubmissionTransmittalInfo
  versions?: DocumentVersion[]
  resubmittedOn?: string[]
  attachments?: VerificationAttachment[]
  supervisorValidation?: {
    supervisor: string
    status: 'Validated'
    validatedAt?: string
    remarks?: string
  }
  hrVerification?: {
    verifiedBy: string
    verifiedAt: string
    remarks?: string
  }
}

const SUBMISSION_SELECT_SQL = `
  SELECT
    d.id,
    d.submitted_at,
    d.submitted_by,
    d.is_late,
    d.payroll_type_id,
    (d.history - 'fileBlobs') AS history,
    e.employee_no,
    COALESCE(
      NULLIF(TRIM(CONCAT_WS(' ', e.first_name, e.middle_name, e.last_name)), ''),
      u_sub.username,
      ''
    ) AS full_name,
    d.period_label,
    st.name AS status_name,
    d.file_path,
    d.remarks AS item_remarks,
    d.document_type AS document_type_name,
    lv_sup.verified_at AS sup_verified_at,
    lv_sup.remarks AS sup_remarks,
    u_sup.username AS sup_username,
    lv_hr.verified_at AS hr_verified_at,
    lv_hr.remarks AS hr_remarks,
    u_hr.username AS hr_username
  FROM documents d
  LEFT JOIN employees e ON e.id = d.employee_id
  LEFT JOIN users u_sub ON u_sub.id = d.submitted_by
  JOIN statuses st ON st.id = d.status_id
  LEFT JOIN logbook_verifications lv_sup ON lv_sup.document_id = d.id AND lv_sup.verification_stage = 'SUPERVISOR'
  LEFT JOIN users u_sup ON u_sup.id = lv_sup.verified_by
  LEFT JOIN logbook_verifications lv_hr ON lv_hr.document_id = d.id AND lv_hr.verification_stage = 'HR'
  LEFT JOIN users u_hr ON u_hr.id = lv_hr.verified_by
`

function mapSubmissionRow(row: any): SubmissionRecord {
  const fallbackFilename = row.file_path ? path.basename(row.file_path) : 'document.pdf'
  const submittedOn = row.submitted_at
    ? new Date(row.submitted_at).toISOString().split('T')[0]
    : new Date().toISOString().split('T')[0]
  const uploadedAt = row.submitted_at ? new Date(row.submitted_at).toISOString() : undefined
  const historyObj =
    row.history && typeof row.history === 'object' && !Array.isArray(row.history)
      ? row.history
      : {}

  const storedAttachments: VerificationAttachment[] =
    Array.isArray(historyObj.attachments) && historyObj.attachments.length > 0
      ? historyObj.attachments.map((att: any) => {
          const serverFilename = String(att.storedFilename || att.filename || fallbackFilename)
          const humanName = att.originalName
            ? String(att.originalName)
            : att.storedFilename && att.filename
              ? String(att.filename)
              : undefined
          return {
            requirementId: String(att.requirementId || 'doc-primary'),
            filename: serverFilename,
            storedFilename: serverFilename,
            originalName: humanName,
            documentType: String(att.documentType || row.document_type_name || 'Supporting Document'),
            available: att.available !== false,
            previewAvailable: att.previewAvailable !== false,
            uploadedAt: att.uploadedAt || uploadedAt,
          }
        })
      : [
          {
            requirementId: 'doc-primary',
            filename: fallbackFilename,
            storedFilename: fallbackFilename,
            documentType: row.document_type_name || 'Supporting Document',
            available: Boolean(row.file_path),
            previewAvailable: Boolean(row.file_path),
            uploadedAt,
          },
        ]

  const storedVersions: DocumentVersion[] =
    Array.isArray(historyObj.versions) && historyObj.versions.length > 0
      ? historyObj.versions
      : [
          {
            version: 1,
            submittedOn,
            files: storedAttachments.map((a) => a.originalName || a.filename),
          },
        ]

  const storedResubmittedOn: string[] | undefined =
    Array.isArray(historyObj.resubmittedOn) && historyObj.resubmittedOn.length > 0
      ? historyObj.resubmittedOn
      : undefined

  const storedReturnInfo =
    historyObj.returnInfo && typeof historyObj.returnInfo === 'object'
      ? historyObj.returnInfo
      : undefined

  const storedTransmittal =
    historyObj.transmittal && typeof historyObj.transmittal === 'object'
      ? historyObj.transmittal
      : undefined

  return {
    id: `SUB-${row.id}`,
    employeeId: row.employee_no || (row.submitted_by ? `USR-${row.submitted_by}` : ''),
    employeeName: row.full_name || '',
    submittedByUserId: row.submitted_by ? Number(row.submitted_by) : undefined,
    payrollType: row.payroll_type_id || 'Regular Monthly Payroll',
    period: row.period_label || 'November 2026',
    submittedOn,
    status: (row.status_name as SubmissionStatus) || 'Submitted',
    remark: row.item_remarks || undefined,
    returnInfo: storedReturnInfo,
    transmittal: storedTransmittal,
    versions: storedVersions,
    resubmittedOn: storedResubmittedOn,
    attachments: storedAttachments,
    supervisorValidation: row.sup_verified_at
      ? {
          supervisor: row.sup_username || 'Supervisor',
          status: 'Validated',
          validatedAt: new Date(row.sup_verified_at).toISOString(),
          remarks: row.sup_remarks || undefined,
        }
      : undefined,
    hrVerification: row.hr_verified_at
      ? {
          verifiedBy: row.hr_username || 'HR Office',
          verifiedAt: new Date(row.hr_verified_at).toISOString(),
          remarks: row.hr_remarks || undefined,
        }
      : undefined,
  }
}

function extractNumericSubmissionId(id: string): number | null {
  const clean = id.trim().replace(/^SUB-/i, '')
  const num = parseInt(clean, 10)
  return isNaN(num) ? null : num
}

export const attachmentsService = {
  async findAll(filter?: string | { employeeId?: string; submittedByUserId?: number }): Promise<SubmissionRecord[]> {
    let queryText = `${SUBMISSION_SELECT_SQL} WHERE d.record_kind = 'SUBMISSION'`
    const params: any[] = []
    const employeeId = typeof filter === 'string' ? filter : filter?.employeeId
    const submittedByUserId = typeof filter === 'object' ? filter?.submittedByUserId : undefined

    const ownerClauses: string[] = []
    if (employeeId && !/^USR-/i.test(employeeId.trim())) {
      params.push(employeeId.trim())
      const idx = params.length
      ownerClauses.push(`e.employee_no = $${idx} OR (d.employee_id::text = $${idx} AND $${idx} ~ '^[0-9]+$')`)
    }
    if (submittedByUserId) {
      params.push(submittedByUserId)
      ownerClauses.push(`d.submitted_by = $${params.length}`)
    }
    if (ownerClauses.length > 0) {
      queryText += ` AND (${ownerClauses.join(' OR ')})`
    }

    queryText += ` ORDER BY d.id DESC`

    const res = await pool.query(queryText, params)
    return res.rows.map(mapSubmissionRow)
  },

  async findById(id: string): Promise<SubmissionRecord | undefined> {
    const numId = extractNumericSubmissionId(id)
    if (numId === null) return undefined

    const res = await pool.query(
      `${SUBMISSION_SELECT_SQL} WHERE d.id = $1 AND d.record_kind = 'SUBMISSION' LIMIT 1`,
      [numId],
    )
    if (res.rows.length === 0) return undefined
    return mapSubmissionRow(res.rows[0])
  },

  async create(
    data: Omit<SubmissionRecord, 'id' | 'submittedOn' | 'status'> & { id?: string; status?: SubmissionStatus },
    actingUserId?: number | null,
    ip?: string | null,
  ): Promise<SubmissionRecord> {
    let emp: {
      id: number
      employee_no: string
      employment_type: string | null
      full_name: string
      office_id: number | null
    } | null = null

    const candidateEmp = data.employeeId ? String(data.employeeId).trim() : ''
    if (candidateEmp && !/^USR-/i.test(candidateEmp)) {
      const empRes = await pool.query(
        `SELECT e.id, e.employee_no, e.employment_type,
                TRIM(CONCAT_WS(' ', e.first_name, e.middle_name, e.last_name)) AS full_name,
                a.office_id
         FROM employees e
         LEFT JOIN LATERAL (
           SELECT office_id FROM appointments WHERE employee_id = e.id ORDER BY effective_from DESC, id DESC LIMIT 1
         ) a ON TRUE
         WHERE e.employee_no = $1 OR (e.id::text = $1 AND $1 ~ '^[0-9]+$')
         LIMIT 1`,
        [candidateEmp],
      )
      if (empRes.rows.length > 0) {
        emp = empRes.rows[0]
      }
    }

    if (!emp && actingUserId) {
      const empRes = await pool.query(
        `SELECT e.id, e.employee_no, e.employment_type,
                TRIM(CONCAT_WS(' ', e.first_name, e.middle_name, e.last_name)) AS full_name,
                a.office_id
         FROM users u
         JOIN employees e ON e.id = u.employee_id
         LEFT JOIN LATERAL (
           SELECT office_id FROM appointments WHERE employee_id = e.id ORDER BY effective_from DESC, id DESC LIMIT 1
         ) a ON TRUE
         WHERE u.id = $1
         LIMIT 1`,
        [actingUserId],
      )
      if (empRes.rows.length > 0) {
        emp = empRes.rows[0]
      }
    }

    if (!emp && !actingUserId) {
      throw new Error(`Employee ${data.employeeId} not found.`)
    }

    const nowIso = new Date().toISOString()
    const todayIso = nowIso.split('T')[0]
    const normalizedAttachments: VerificationAttachment[] =
      data.attachments && data.attachments.length > 0
        ? data.attachments.map((att) => {
            const serverFilename = String(att.storedFilename || att.filename)
            return {
              requirementId: att.requirementId || 'doc-primary',
              filename: serverFilename,
              storedFilename: serverFilename,
              originalName: att.originalName,
              documentType: att.documentType || 'Supporting Document',
              available: att.available !== false,
              previewAvailable: att.previewAvailable !== false,
              uploadedAt: att.uploadedAt || nowIso,
            }
          })
        : [
            {
              requirementId: 'doc-primary',
              filename: 'document.pdf',
              documentType: 'Supporting Document',
              available: false,
              previewAvailable: false,
              uploadedAt: nowIso,
            },
          ]

    const fileBlobs: Record<string, StoredFileBlob> = {}
    for (const att of normalizedAttachments) {
      const key = path.basename(String(att.storedFilename || att.filename || ''))
      if (key && !fileBlobs[key]) {
        const blob = readUploadedFileBlob(key)
        if (blob) fileBlobs[key] = blob
      }
    }

    const firstFilename = normalizedAttachments[0]?.filename || 'document.pdf'
    const docTypeName =
      Array.from(new Set(normalizedAttachments.map((a) => a.documentType).filter(Boolean)))
        .join(', ')
        .slice(0, 150) || 'Supporting Document'
    const payrollTypeId = (data.payrollType || 'Regular Monthly Payroll').slice(0, 100)
    const statusCode = (data.status || 'Submitted').toUpperCase()
    const initialVersions: DocumentVersion[] =
      data.versions && data.versions.length > 0
        ? data.versions
        : [
            {
              version: 1,
              submittedOn: todayIso,
              files: normalizedAttachments.map((a) => a.originalName || a.filename),
            },
          ]
    const historyPayload = {
      attachments: normalizedAttachments,
      versions: initialVersions,
      resubmittedOn: data.resubmittedOn || [],
      ...(Object.keys(fileBlobs).length > 0 ? { fileBlobs } : {}),
    }

    const client = await pool.connect()
    try {
      await client.query('BEGIN')

      const periodLabel = data.period || 'November 2026'

      const officeId =
        emp?.office_id ||
        Number((await client.query(`SELECT id FROM offices ORDER BY id ASC LIMIT 1`)).rows[0].id)

      const submittedBy =
        actingUserId ||
        Number((await client.query(`SELECT id FROM users ORDER BY id ASC LIMIT 1`)).rows[0].id)

      const statusRes = await client.query(
        `SELECT id FROM statuses WHERE category = 'SUBMISSION' AND UPPER(code) = $1 LIMIT 1`,
        [statusCode],
      )
      const statusId = Number(
        statusRes.rows[0]?.id ||
          (await client.query(`SELECT id FROM statuses WHERE category = 'SUBMISSION' AND code = 'SUBMITTED' LIMIT 1`))
            .rows[0].id,
      )

      const isRequired = ['daily time record (dtr)', 'faculty service record (fsr)', 'accomplishment report', 'individual weekly accomplishment report (iwar)'].some((k) =>
        docTypeName.toLowerCase().includes(k),
      )

      const docRes = await client.query(
        `INSERT INTO documents (
           record_kind, payroll_type_id, period_label, office_id, employee_id, submitted_by,
           document_type, employment_type, is_required,
           file_path, is_complete, remarks, history,
           submitted_at, is_late, status_id
         )
         VALUES ('SUBMISSION', $1, $2, $3, $4, $5, $6, $7, $8, $9, TRUE, $10, $11::jsonb, CURRENT_TIMESTAMP, $12, $13)
         RETURNING id`,
        [
          payrollTypeId,
          periodLabel,
          officeId,
          emp?.id ?? null,
          submittedBy,
          docTypeName,
          emp?.employment_type || null,
          isRequired,
          `/uploads/${firstFilename}`,
          data.remark || null,
          JSON.stringify(historyPayload),
          statusCode === 'LATE',
          statusId,
        ],
      )
      const submissionId = Number(docRes.rows[0].id)

      await auditService.logAction(
        submittedBy,
        `Created submission SUB-${submissionId} for ${emp?.full_name || `user #${submittedBy}`}`,
        { submissionId, employeeNo: emp?.employee_no || null, payrollType: payrollTypeId, status: data.status || 'Submitted' },
        ip || null,
        'DOCUMENT_SUBMISSION',
        submissionId,
      )

      await client.query('COMMIT')
      return (await attachmentsService.findById(`SUB-${submissionId}`))!
    } catch (err) {
      await client.query('ROLLBACK')
      throw err
    } finally {
      client.release()
    }
  },

  async update(
    id: string,
    updateData: Partial<SubmissionRecord>,
    actingUserId?: number | null,
    ip?: string | null,
  ): Promise<SubmissionRecord | undefined> {
    const numId = extractNumericSubmissionId(id)
    if (numId === null) return undefined
    const existing = await attachmentsService.findById(id)
    if (!existing) return undefined

    const client = await pool.connect()
    try {
      await client.query('BEGIN')

      if (updateData.status) {
        const stRes = await client.query(
          `SELECT id FROM statuses WHERE category = 'SUBMISSION' AND UPPER(code) = $1 LIMIT 1`,
          [updateData.status.toUpperCase()],
        )
        if (stRes.rows.length > 0) {
          await client.query(`UPDATE documents SET status_id = $1 WHERE id = $2`, [
            stRes.rows[0].id,
            numId,
          ])
        }
      }

      if (updateData.remark !== undefined) {
        await client.query(`UPDATE documents SET remarks = $1 WHERE id = $2`, [
          updateData.remark,
          numId,
        ])
      }

      if (
        updateData.attachments !== undefined ||
        updateData.versions !== undefined ||
        updateData.resubmittedOn !== undefined ||
        updateData.returnInfo !== undefined ||
        updateData.transmittal !== undefined
      ) {
        const rawNextAttachments = updateData.attachments ?? existing.attachments ?? []
        const nextAttachments = rawNextAttachments.map((att: any) => {
          const serverFilename = String(att.storedFilename || att.filename)
          const humanName = att.originalName
            ? String(att.originalName)
            : att.storedFilename && att.filename
              ? String(att.filename)
              : undefined
          return {
            ...att,
            filename: serverFilename,
            storedFilename: serverFilename,
            ...(humanName ? { originalName: humanName } : {}),
          }
        })
        const existingBlobRes = await client.query(
          `SELECT history->'fileBlobs' AS file_blobs FROM documents WHERE id = $1 LIMIT 1`,
          [numId],
        )
        const existingBlobs: Record<string, StoredFileBlob> =
          existingBlobRes.rows[0]?.file_blobs &&
          typeof existingBlobRes.rows[0].file_blobs === 'object' &&
          !Array.isArray(existingBlobRes.rows[0].file_blobs)
            ? { ...existingBlobRes.rows[0].file_blobs }
            : {}

        for (const att of nextAttachments) {
          const key = path.basename(String(att.storedFilename || att.filename || ''))
          if (key && !existingBlobs[key]) {
            const blob = readUploadedFileBlob(key)
            if (blob) existingBlobs[key] = blob
          }
        }

        const nextVersions = updateData.versions ?? existing.versions ?? []
        const nextResubmittedOn = updateData.resubmittedOn ?? existing.resubmittedOn ?? []
        const nextReturnInfo = updateData.returnInfo ?? existing.returnInfo
        const nextTransmittal = updateData.transmittal ?? existing.transmittal
        const nextHistory: Record<string, any> = {
          attachments: nextAttachments,
          versions: nextVersions,
          resubmittedOn: nextResubmittedOn,
          ...(nextReturnInfo ? { returnInfo: nextReturnInfo } : {}),
          ...(nextTransmittal ? { transmittal: nextTransmittal } : {}),
          ...(Object.keys(existingBlobs).length > 0 ? { fileBlobs: existingBlobs } : {}),
        }
        const firstFilename = nextAttachments[0]?.storedFilename || nextAttachments[0]?.filename
        const docTypesSummary = Array.from(
          new Set(nextAttachments.map((a) => a.documentType).filter(Boolean)),
        )
          .join(', ')
          .slice(0, 150)

        await client.query(
          `UPDATE documents
           SET history = $1::jsonb,
               file_path = COALESCE($2, file_path),
               document_type = COALESCE(NULLIF($3, ''), document_type),
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $4`,
          [
            JSON.stringify(nextHistory),
            firstFilename ? `/uploads/${firstFilename}` : null,
            docTypesSummary,
            numId,
          ],
        )
      }

      const verifierId =
        actingUserId ||
        Number((await client.query(`SELECT id FROM users ORDER BY id ASC LIMIT 1`)).rows[0].id)

      if (updateData.supervisorValidation) {
        await client.query(
          `INSERT INTO logbook_verifications (document_id, verification_stage, verified_by, verified_at, result, remarks)
           VALUES ($1, 'SUPERVISOR', $2, CURRENT_TIMESTAMP, 'PASSED', $3)
           ON CONFLICT (document_id, verification_stage)
           DO UPDATE SET verified_by = EXCLUDED.verified_by, verified_at = CURRENT_TIMESTAMP, result = 'PASSED', remarks = EXCLUDED.remarks`,
          [numId, verifierId, updateData.supervisorValidation.remarks || null],
        )
      }

      if (updateData.hrVerification) {
        await client.query(
          `INSERT INTO logbook_verifications (document_id, verification_stage, verified_by, verified_at, result, remarks)
           VALUES ($1, 'HR', $2, CURRENT_TIMESTAMP, 'PASSED', $3)
           ON CONFLICT (document_id, verification_stage)
           DO UPDATE SET verified_by = EXCLUDED.verified_by, verified_at = CURRENT_TIMESTAMP, result = 'PASSED', remarks = EXCLUDED.remarks`,
          [numId, verifierId, updateData.hrVerification.remarks || null],
        )
      }

      if (updateData.transmittal || updateData.status?.toUpperCase() === 'TRANSMITTED') {
        const trNo = String(updateData.transmittal?.id || `TR-SUB-${numId}`).trim().slice(0, 100)
        const fromOfficeRes = await client.query(
          `SELECT id FROM offices WHERE UPPER(code) = 'HRO' OR LOWER(name) LIKE '%human resource%' ORDER BY id ASC LIMIT 1`,
        )
        const toOfficeRes = await client.query(
          `SELECT id FROM offices WHERE UPPER(code) = 'ACCT' OR LOWER(name) LIKE '%accounting%' ORDER BY id ASC LIMIT 1`,
        )
        const fallbackOfficeRes = await client.query(`SELECT id FROM offices ORDER BY id ASC LIMIT 1`)
        const trStatusRes = await client.query(
          `SELECT id FROM statuses WHERE category = 'TRANSMITTAL' AND code = 'SENT' LIMIT 1`,
        )
        const fromOfficeId = Number(fromOfficeRes.rows[0]?.id || fallbackOfficeRes.rows[0]?.id)
        const toOfficeId = Number(toOfficeRes.rows[0]?.id || fallbackOfficeRes.rows[0]?.id)
        const trStatusId = Number(trStatusRes.rows[0]?.id || 0)

        if (fromOfficeId && toOfficeId && trStatusId) {
          const sentAt = updateData.transmittal?.issuedAt || new Date().toISOString()
          const trRes = await client.query(
            `INSERT INTO transmittals (transmittal_no, from_office_id, to_office_id, created_by, sent_at, status_id)
             VALUES ($1, $2, $3, $4, $5, $6)
             ON CONFLICT (transmittal_no) DO UPDATE
             SET sent_at = COALESCE(transmittals.sent_at, EXCLUDED.sent_at)
             RETURNING id`,
            [trNo, fromOfficeId, toOfficeId, verifierId, sentAt, trStatusId],
          )
          const transmittalId = Number(trRes.rows[0].id)
          await client.query(
            `INSERT INTO transmittal_items (transmittal_id, document_id)
             VALUES ($1, $2)
             ON CONFLICT (transmittal_id, document_id) DO NOTHING`,
            [transmittalId, numId],
          )
        }
      }

      await auditService.logAction(
        verifierId,
        `Updated submission SUB-${numId} - Status: ${updateData.status || existing.status}`,
        { submissionId: numId, updateFields: Object.keys(updateData) },
        ip || null,
        'DOCUMENT_SUBMISSION',
        numId,
      )

      await client.query('COMMIT')
      return attachmentsService.findById(`SUB-${numId}`)
    } catch (err) {
      await client.query('ROLLBACK')
      throw err
    } finally {
      client.release()
    }
  },
}
