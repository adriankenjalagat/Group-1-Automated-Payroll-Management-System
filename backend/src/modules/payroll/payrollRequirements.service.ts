import { pool } from '../../config/db'
import { auditService } from '../audit/audit.service'

export interface DocumentRequirementRecord {
  id: string
  dbId: number
  payrollTypeId: string
  name: string
  description: string
  type: 'Mandatory' | 'Conditional'
  trigger: string | null
  source: string
  office: string
  confirmation: 'Pending Confirmation' | 'Confirmed'
  effectiveDate: string
  active: boolean
  history: string[]
}

function mapRequirementRow(row: any): DocumentRequirementRecord {
  const effectiveDate = row.effective_date
    ? new Date(row.effective_date).toISOString().split('T')[0]
    : ''

  return {
    id: `REQ-${row.id}`,
    dbId: Number(row.id),
    payrollTypeId: row.payroll_type_id || '',
    name: row.document_type,
    description: row.description || '',
    type: row.requirement_type === 'Conditional' ? 'Conditional' : 'Mandatory',
    trigger: row.trigger_condition || null,
    source: row.source || '',
    office: row.confirming_office || '',
    confirmation: row.confirmation === 'Confirmed' ? 'Confirmed' : 'Pending Confirmation',
    effectiveDate,
    active: row.is_active !== false,
    history: Array.isArray(row.history) ? row.history.map(String) : [],
  }
}

function parseRequirementId(rawId: string): number | null {
  const clean = String(rawId || '').trim().replace(/^REQ-/i, '')
  const num = parseInt(clean, 10)
  return isNaN(num) ? null : num
}

export const payrollRequirementsService = {
  async findAll(payrollTypeId?: string): Promise<DocumentRequirementRecord[]> {
    const params: any[] = []
    let query = `SELECT * FROM documents WHERE record_kind = 'REQUIREMENT'`
    if (payrollTypeId) {
      query += ` AND payroll_type_id = $1`
      params.push(payrollTypeId.trim())
    }
    query += ` ORDER BY id ASC`

    const res = await pool.query(query, params)
    return res.rows.map(mapRequirementRow)
  },

  async create(
    input: {
      payrollTypeId: string
      name: string
      description?: string
      type?: 'Mandatory' | 'Conditional'
      trigger?: string | null
      source?: string
      office?: string
      confirmation?: 'Pending Confirmation' | 'Confirmed'
      effectiveDate?: string
    },
    actingUserId?: number | null,
    ip?: string | null,
  ): Promise<DocumentRequirementRecord> {
    const payrollTypeId = String(input.payrollTypeId || '').trim()
    const name = String(input.name || '').trim()
    const reqType = input.type === 'Conditional' ? 'Conditional' : 'Mandatory'
    const trigger = reqType === 'Conditional' ? String(input.trigger || '').trim() || null : null

    if (!payrollTypeId) {
      const err = new Error('Payroll type is required.')
      ;(err as any).statusCode = 400
      throw err
    }
    if (!name) {
      const err = new Error('Enter a document name.')
      ;(err as any).statusCode = 400
      throw err
    }
    if (reqType === 'Conditional' && !trigger) {
      const err = new Error('Select a triggering condition.')
      ;(err as any).statusCode = 400
      throw err
    }

    const dupCheck = await pool.query(
      `SELECT id FROM documents
       WHERE record_kind = 'REQUIREMENT'
         AND payroll_type_id = $1
         AND LOWER(document_type) = LOWER($2)
         AND COALESCE(trigger_condition, '') = COALESCE($3, '')
       LIMIT 1`,
      [payrollTypeId, name, trigger || ''],
    )
    if (dupCheck.rows.length > 0) {
      const err = new Error('This payroll type already has the same document and triggering condition.')
      ;(err as any).statusCode = 409
      throw err
    }

    const effectiveDate = input.effectiveDate && input.effectiveDate.trim() ? input.effectiveDate.trim() : null
    const history = ['Added and saved to PostgreSQL database.']

    const res = await pool.query(
      `INSERT INTO documents (
         record_kind, payroll_type_id, document_type, description, requirement_type,
         trigger_condition, source, confirming_office, confirmation, effective_date,
         is_required, is_active, history
       ) VALUES ('REQUIREMENT', $1, $2, $3, $4, $5, $6, $7, $8, $9::date, $10, TRUE, $11::jsonb)
       RETURNING *`,
      [
        payrollTypeId,
        name,
        (input.description || '').trim(),
        reqType,
        trigger,
        (input.source || '').trim(),
        (input.office || '').trim(),
        input.confirmation === 'Confirmed' ? 'Confirmed' : 'Pending Confirmation',
        effectiveDate,
        reqType === 'Mandatory',
        JSON.stringify(history),
      ],
    )

    const created = mapRequirementRow(res.rows[0])

    await auditService.logAction(
      actingUserId || null,
      `Added document requirement "${name}" to ${payrollTypeId}`,
      { requirementId: created.dbId, payrollTypeId, name, type: reqType, trigger },
      ip || null,
      'DOCUMENT_REQUIREMENT',
      created.dbId,
    )

    return created
  },

  async update(
    rawId: string,
    input: {
      payrollTypeId?: string
      name: string
      description?: string
      type?: 'Mandatory' | 'Conditional'
      trigger?: string | null
      source?: string
      office?: string
      confirmation?: 'Pending Confirmation' | 'Confirmed'
      effectiveDate?: string
    },
    actingUserId?: number | null,
    ip?: string | null,
  ): Promise<DocumentRequirementRecord | undefined> {
    const id = parseRequirementId(rawId)
    if (id === null) return undefined

    const existingRes = await pool.query(
      `SELECT * FROM documents WHERE id = $1 AND record_kind = 'REQUIREMENT' LIMIT 1`,
      [id],
    )
    if (existingRes.rows.length === 0) return undefined
    const existing = existingRes.rows[0]

    const payrollTypeId = (input.payrollTypeId || existing.payroll_type_id || '').trim()
    const name = String(input.name || '').trim()
    const reqType = input.type === 'Conditional' ? 'Conditional' : 'Mandatory'
    const trigger = reqType === 'Conditional' ? String(input.trigger || '').trim() || null : null

    if (!name) {
      const err = new Error('Enter a document name.')
      ;(err as any).statusCode = 400
      throw err
    }
    if (reqType === 'Conditional' && !trigger) {
      const err = new Error('Select a triggering condition.')
      ;(err as any).statusCode = 400
      throw err
    }

    const dupCheck = await pool.query(
      `SELECT id FROM documents
       WHERE record_kind = 'REQUIREMENT'
         AND payroll_type_id = $1
         AND LOWER(document_type) = LOWER($2)
         AND COALESCE(trigger_condition, '') = COALESCE($3, '')
         AND id != $4
       LIMIT 1`,
      [payrollTypeId, name, trigger || '', id],
    )
    if (dupCheck.rows.length > 0) {
      const err = new Error('This payroll type already has the same document and triggering condition.')
      ;(err as any).statusCode = 409
      throw err
    }

    const existingHistory = Array.isArray(existing.history) ? existing.history.map(String) : []
    const nextHistory = [...existingHistory, 'Configuration updated and saved to PostgreSQL database.']
    const effectiveDate = input.effectiveDate && input.effectiveDate.trim() ? input.effectiveDate.trim() : null

    const res = await pool.query(
      `UPDATE documents
       SET payroll_type_id = $1,
           document_type = $2,
           description = $3,
           requirement_type = $4,
           trigger_condition = $5,
           source = $6,
           confirming_office = $7,
           confirmation = $8,
           effective_date = $9::date,
           is_required = $10,
           history = $11::jsonb,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $12 AND record_kind = 'REQUIREMENT'
       RETURNING *`,
      [
        payrollTypeId,
        name,
        (input.description || '').trim(),
        reqType,
        trigger,
        (input.source || '').trim(),
        (input.office || '').trim(),
        input.confirmation === 'Confirmed' ? 'Confirmed' : 'Pending Confirmation',
        effectiveDate,
        reqType === 'Mandatory',
        JSON.stringify(nextHistory),
        id,
      ],
    )

    const updated = mapRequirementRow(res.rows[0])

    await auditService.logAction(
      actingUserId || null,
      `Updated document requirement "${name}" on ${payrollTypeId}`,
      { requirementId: id, payrollTypeId, name, type: reqType, trigger },
      ip || null,
      'DOCUMENT_REQUIREMENT',
      id,
    )

    return updated
  },

  async deactivate(
    rawId: string,
    actingUserId?: number | null,
    ip?: string | null,
  ): Promise<DocumentRequirementRecord | undefined> {
    const id = parseRequirementId(rawId)
    if (id === null) return undefined

    const existingRes = await pool.query(
      `SELECT * FROM documents WHERE id = $1 AND record_kind = 'REQUIREMENT' LIMIT 1`,
      [id],
    )
    if (existingRes.rows.length === 0) return undefined
    const existing = existingRes.rows[0]

    const existingHistory = Array.isArray(existing.history) ? existing.history.map(String) : []
    const nextHistory = [
      ...existingHistory,
      'Deactivated in PostgreSQL database; retained for historical reference.',
    ]

    const res = await pool.query(
      `UPDATE documents
       SET is_active = FALSE,
           history = $1::jsonb,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $2 AND record_kind = 'REQUIREMENT'
       RETURNING *`,
      [JSON.stringify(nextHistory), id],
    )

    const updated = mapRequirementRow(res.rows[0])

    await auditService.logAction(
      actingUserId || null,
      `Deactivated document requirement "${existing.document_type}" on ${existing.payroll_type_id}`,
      { requirementId: id, payrollTypeId: existing.payroll_type_id, name: existing.document_type },
      ip || null,
      'DOCUMENT_REQUIREMENT',
      id,
    )

    return updated
  },
}
