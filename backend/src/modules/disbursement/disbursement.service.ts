import { pool } from '../../config/db'
import { auditService } from '../audit/audit.service'
import { notifyRoleUsers } from '../approvals/approvals.service'
import type { AuthPayload } from '../../middleware/auth'

async function getStatusId(client: any, category: string, code: string): Promise<number> {
  const res = await client.query(
    `SELECT id FROM statuses WHERE category = $1 AND code = $2 LIMIT 1`,
    [category, code],
  )
  if (res.rows.length > 0) return Number(res.rows[0].id)
  const fallback = await client.query(
    `SELECT id FROM statuses WHERE category = $1 ORDER BY id ASC LIMIT 1`,
    [category],
  )
  return Number(fallback.rows[0].id)
}

async function ensureWorkflowStep(
  client: any,
  documentType: 'PAYROLL' | 'ORAS' | 'BURAS' | 'DV',
  stepOrder: number,
  role: string,
  useCostCenter: boolean,
  stepName: string,
): Promise<number> {
  const existing = await client.query(
    `SELECT id FROM workflows WHERE document_type = $1 AND step_order = $2 LIMIT 1`,
    [documentType, stepOrder],
  )
  if (existing.rows.length > 0) return Number(existing.rows[0].id)
  const inserted = await client.query(
    `INSERT INTO workflows (name, document_type, step_order, role, use_cost_center_signatory, step_name)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (document_type, step_order) DO NOTHING
     RETURNING id`,
    [`${documentType} Approval Workflow`, documentType, stepOrder, role, useCostCenter, stepName],
  )
  if (inserted.rows.length > 0) return Number(inserted.rows[0].id)
  const refetch = await client.query(
    `SELECT id FROM workflows WHERE document_type = $1 AND step_order = $2 LIMIT 1`,
    [documentType, stepOrder],
  )
  return Number(refetch.rows[0].id)
}

export interface JournalLine {
  id: string
  accountCode: string
  accountTitle: string
  debit: number
  credit: number
}

export interface JournalEntry {
  id: string
  reference: string
  date: string
  lines: JournalLine[]
  totalDebit: number
  totalCredit: number
  isBalanced: boolean
}

export interface DisbursementVoucher {
  dvNumber: string
  date: string
  payrollId: number
  payrollTitle: string
  period: string
  fundSource: string
  budgetDocument: {
    type: 'ORAS' | 'BURAS'
    number: string
    amount: number
    certified: boolean
  }
  payee: string
  office: string
  particulars: string
  grossAmount: number
  deductions: number
  netAmount: number
  modeOfPayment: 'ADA' | 'MDS Check' | 'Commercial Bank'
  journalEntry: JournalEntry
  status: 'Draft' | 'Certified' | 'Approved' | 'Released'
  prerequisitesMet: boolean
}

export interface LandBankRecord {
  accountNumber: string
  employeeNo: string
  employeeName: string
  netAmount: number
  validAccount: boolean
  bankName?: string
}

export interface ManualDisbursementRecord {
  employeeId?: number
  employeeNo: string
  employeeName: string
  netAmount: number
  reason: string
}

export interface LandBankReconciliation {
  totalApprovedPayrollAmount: number
  bankDisbursementAmount: number
  manualDisbursementAmount: number
  isReconciled: boolean
  accountingDecisionRequired: string
}

export interface LandBankExport {
  filename: string
  generatedAt: string
  companyCode: string
  totalRecords: number
  totalAmount: number
  records: LandBankRecord[]
  content: string
  missingAccountsCount: number
  manualDisbursementEmployees: ManualDisbursementRecord[]
  manualDisbursementAmount: number
  totalApprovedPayrollAmount: number
  reconciliation: LandBankReconciliation
}

export function isValidLandBankAccount(accountNumber?: string | null): boolean {
  if (!accountNumber) return false
  const clean = accountNumber.trim()
  if (!/^\d{10,16}$/.test(clean)) return false
  if (/^(\d)\1+$/.test(clean)) return false
  if (clean === '1234567890' || clean === '0123456789' || clean === '9876543210') return false
  return true
}

export interface DisbursementRecord {
  id: number
  payrollId: number
  dvNumber?: string
  method: string
  status: string
  releasedAt?: string
  fundSource?: string
  budgetDocumentType?: string
  budgetDocumentNumber?: string
  journalEntry?: JournalEntry
  adaAdcaNumber?: string
  bankUploadFilename?: string
  totalAmount: number
  createdAt: string
}

const PAYROLL_DETAIL_SQL = `
  SELECT p.*,
         p.gross_pay AS total_gross,
         p.net_pay AS total_net,
         p.period_label,
         o.name AS office_name,
         f.code AS fund_code,
         st_slip.code AS slip_type_code,
         p.employment_type AS emp_type_name,
         st.code AS status_code,
         e.id AS employee_id,
         e.employee_no,
         TRIM(CONCAT_WS(' ', e.first_name, e.middle_name, e.last_name)) AS employee_name,
         e.bank_account_no
  FROM payrolls p
  JOIN offices o ON o.id = p.office_id
  JOIN funds f ON f.id = p.fund_id
  JOIN slip_types st_slip ON st_slip.id = f.slip_type_id
  JOIN statuses st ON st.id = p.status_id
  JOIN appointments a ON a.id = p.appointment_id
  JOIN employees e ON e.id = a.employee_id
`

export const disbursementService = {
  async findAll(): Promise<DisbursementRecord[]> {
    const res = await pool.query(
      `SELECT os.id,
              os.payroll_id,
              os.slip_no AS budget_document_number,
              os.amount AS total_amount,
              dv.dv_no AS dv_number,
              dv.dv_date,
              COALESCE(st_dv.name, st_os.name, 'Scheduled') AS status,
              f.code AS fund_source,
              slt.code AS budget_document_type,
              af.ada_no AS ada_adca_number,
              buf.file_name AS bank_upload_filename,
              af.generated_at AS released_at
       FROM obligation_slips os
       JOIN payrolls p ON p.id = os.payroll_id
       JOIN funds f ON f.id = p.fund_id
       JOIN slip_types slt ON slt.id = f.slip_type_id
       JOIN statuses st_os ON st_os.id = os.status_id
       LEFT JOIN disbursement_vouchers dv ON dv.obligation_slip_id = os.id
       LEFT JOIN statuses st_dv ON st_dv.id = dv.status_id
       LEFT JOIN LATERAL (
         SELECT * FROM ada_forms WHERE payroll_id = os.payroll_id ORDER BY id DESC LIMIT 1
       ) af ON TRUE
       LEFT JOIN bank_upload_files buf ON buf.ada_id = af.id
       ORDER BY os.id DESC`,
    )
    return res.rows.map((r: any) => ({
      id: Number(r.id),
      payrollId: Number(r.payroll_id),
      dvNumber: r.dv_number || undefined,
      method: 'ADA',
      status: r.status || 'Scheduled',
      releasedAt: r.released_at ? new Date(r.released_at).toISOString() : undefined,
      fundSource: r.fund_source || 'F01',
      budgetDocumentType: r.budget_document_type || 'ORAS',
      budgetDocumentNumber: r.budget_document_number || undefined,
      adaAdcaNumber: r.ada_adca_number || undefined,
      bankUploadFilename: r.bank_upload_filename || undefined,
      totalAmount: parseFloat(r.total_amount) || 0,
      createdAt: r.dv_date ? new Date(r.dv_date).toISOString() : new Date().toISOString(),
    }))
  },

  async findByPayroll(payrollId: number): Promise<DisbursementRecord | undefined> {
    const all = await disbursementService.findAll()
    return all.find((d) => d.payrollId === payrollId)
  },

  async generateBudgetDocument(payrollId: number): Promise<any> {
    const res = await pool.query(`${PAYROLL_DETAIL_SQL} WHERE p.id = $1`, [payrollId])
    if (res.rows.length === 0) throw new Error(`Payroll record #${payrollId} not found.`)
    const b = res.rows[0]
    const docType = b.slip_type_code === 'BURAS' ? 'BURAS' : 'ORAS'
    const docNumber = `${docType}-${new Date().getFullYear()}-${String(payrollId).padStart(4, '0')}`
    const gross = parseFloat(b.total_gross) || 0

    return {
      documentType: docType,
      documentNumber: docNumber,
      fundSource: b.fund_code || 'F01',
      fundTitle: b.fund_code === 'F01' ? 'General Fund (GAA)' : b.fund_code === 'F05' ? 'Revolving Fund' : 'Trust Fund',
      date: new Date().toISOString().split('T')[0],
      payee: 'MSU-Naawan Personnel / Beneficiaries',
      office: b.office_name || 'Mindanao State University at Naawan',
      particulars: `Obligation/allotment of salaries for ${b.employee_name || b.batch_no} (${b.period_label})`,
      mfoPap: 'Higher Education Program - 310100100002000',
      breakdown: [
        { objectCode: '5-01-01-010', accountTitle: 'Salaries and Wages - Regular', amount: gross },
      ],
      totalAmount: gross,
      certifiedBy: 'Budget Officer',
      status: 'Approved',
    }
  },

  generateJournalEntry(batch: any): JournalEntry {
    const gross = parseFloat(batch.total_gross) || 0
    const ded = parseFloat(batch.total_deductions) || 0
    const net = parseFloat(batch.total_net) || 0

    const lines: JournalLine[] = [
      { id: 'JL-1', accountCode: '5-01-01-010', accountTitle: 'Salaries and Wages - Regular', debit: gross, credit: 0 },
    ]
    if (ded > 0) {
      lines.push({
        id: 'JL-2',
        accountCode: '2-02-01-020',
        accountTitle: 'Statutory & Payroll Deductions Payable',
        debit: 0,
        credit: ded,
      })
    }
    lines.push({
      id: 'JL-3',
      accountCode: '1-01-04-040',
      accountTitle: 'Cash - Modified Disbursement System (MDS), Regular',
      debit: 0,
      credit: net,
    })

    const totalDebit = Math.round(lines.reduce((s, l) => s + l.debit, 0) * 100) / 100
    const totalCredit = Math.round(lines.reduce((s, l) => s + l.credit, 0) * 100) / 100
    return {
      id: `JE-${Date.now()}`,
      reference: `PR-${batch.id}`,
      date: new Date().toISOString().split('T')[0],
      lines,
      totalDebit,
      totalCredit,
      isBalanced: Math.abs(totalDebit - totalCredit) < 0.05,
    }
  },

  async generateDisbursementVoucher(payrollId: number): Promise<DisbursementVoucher> {
    const res = await pool.query(`${PAYROLL_DETAIL_SQL} WHERE p.id = $1`, [payrollId])
    if (res.rows.length === 0) throw new Error(`Payroll record #${payrollId} not found.`)
    const b = res.rows[0]
    const budgetDoc = await disbursementService.generateBudgetDocument(payrollId)
    const journal = disbursementService.generateJournalEntry(b)
    const dvNumber = `DV-${new Date().getFullYear()}-${String(payrollId).padStart(4, '0')}`
    const approved = b.status_code === 'APPROVED' || b.status_code === 'DISBURSED'

    return {
      dvNumber,
      date: new Date().toISOString().split('T')[0],
      payrollId,
      payrollTitle: `${b.emp_type_name || 'Payroll'} - ${b.period_label}`,
      period: b.period_label,
      fundSource: b.fund_code || 'F01',
      budgetDocument: {
        type: budgetDoc.documentType,
        number: budgetDoc.documentNumber,
        amount: budgetDoc.totalAmount,
        certified: true,
      },
      payee: b.employee_name || b.batch_no,
      office: b.office_name,
      particulars: `Payment of salaries for period ${b.period_label} per approved payroll register`,
      grossAmount: parseFloat(b.total_gross) || 0,
      deductions: parseFloat(b.total_deductions) || 0,
      netAmount: parseFloat(b.total_net) || 0,
      modeOfPayment: 'ADA',
      journalEntry: journal,
      status: b.status_code === 'DISBURSED' ? 'Released' : approved ? 'Approved' : 'Draft',
      prerequisitesMet: approved,
    }
  },

  async generateLandBankFile(
    payrollId: number,
    actingUserId?: number | null,
    ip?: string | null,
  ): Promise<LandBankExport> {
    const res = await pool.query(`${PAYROLL_DETAIL_SQL} WHERE p.id = $1`, [payrollId])
    if (res.rows.length === 0) throw new Error(`Payroll record #${payrollId} not found.`)
    const b = res.rows[0]
    const filename = `LB_PAYROLL_${new Date().getFullYear()}_${String(payrollId).padStart(4, '0')}.txt`
    const companyCode = 'MSUN-001'
    const net = parseFloat(b.total_net) || 0
    const rawAccount = b.bank_account_no ? String(b.bank_account_no).trim() : ''

    const records: LandBankRecord[] = []
    const manualDisbursementEmployees: ManualDisbursementRecord[] = []

    if (isValidLandBankAccount(rawAccount)) {
      records.push({
        accountNumber: rawAccount,
        employeeNo: b.employee_no || `EMP-${b.employee_id || 1}`,
        employeeName: b.employee_name || b.batch_no,
        netAmount: net,
        validAccount: true,
        bankName: 'LandBank',
      })
    } else {
      manualDisbursementEmployees.push({
        employeeId: b.employee_id ? Number(b.employee_id) : undefined,
        employeeNo: b.employee_no || `EMP-${b.employee_id || 1}`,
        employeeName: b.employee_name || b.batch_no,
        netAmount: net,
        reason: rawAccount ? 'Invalid bank account number format' : 'No bank account on record',
      })
    }

    const bankAmt = Math.round(records.reduce((s, r) => s + r.netAmount, 0) * 100) / 100
    const manualAmt = Math.round(manualDisbursementEmployees.reduce((s, r) => s + r.netAmount, 0) * 100) / 100

    let content = `H|${companyCode}|${new Date().toISOString().split('T')[0]}|${records.length}|${bankAmt.toFixed(2)}\n`
    records.forEach((r, idx) => {
      content += `D|${idx + 1}|${r.accountNumber}|${r.employeeName.toUpperCase()}|${r.netAmount.toFixed(2)}\n`
    })
    content += `T|${records.length}|${bankAmt.toFixed(2)}\n`

    const reconciliation: LandBankReconciliation = {
      totalApprovedPayrollAmount: net,
      bankDisbursementAmount: bankAmt,
      manualDisbursementAmount: manualAmt,
      isReconciled: Math.abs(net - (bankAmt + manualAmt)) < 0.01,
      accountingDecisionRequired:
        'University Accounting Decision Required for electronic LandBank vs manual check/cash disbursement.',
    }

    if (actingUserId !== undefined) {
      await auditService.logAction(
        actingUserId || null,
        `Generated LandBank disbursement file for payroll #${payrollId}`,
        { payrollId, filename, bankAmt, manualAmt },
        ip || null,
        'BANK_UPLOAD_FILE',
        payrollId,
      )
    }

    return {
      filename,
      generatedAt: new Date().toISOString(),
      companyCode,
      totalRecords: records.length,
      totalAmount: bankAmt,
      records,
      content,
      missingAccountsCount: manualDisbursementEmployees.length,
      manualDisbursementEmployees,
      manualDisbursementAmount: manualAmt,
      totalApprovedPayrollAmount: net,
      reconciliation,
    }
  },

  async saveBudgetDocument(
    payrollId: number,
    payload: {
      action?: 'DRAFT' | 'FORWARD'
      document?: Record<string, any>
      reference?: string
      type?: 'ORAS' | 'BURAS'
      amount?: number
      particulars?: string
      notes?: string
      supportReferences?: string[]
    },
    actorUser: AuthPayload,
    ip?: string | null,
  ): Promise<{ obligationSlipId: number; document: Record<string, any>; workflow: Record<string, any> }> {
    const client = await pool.connect()
    try {
      await client.query('BEGIN')

      const pRes = await client.query(
        `SELECT p.*, f.code AS fund_code, slt.code AS slip_type_code, cc.name AS cost_center_name, o.name AS office_name
         FROM payrolls p
         JOIN funds f ON f.id = p.fund_id
         JOIN slip_types slt ON slt.id = f.slip_type_id
         JOIN cost_centers cc ON cc.id = p.cost_center_id
         JOIN offices o ON o.id = p.office_id
         WHERE p.id = $1
         FOR UPDATE OF p`,
        [payrollId],
      )
      if (pRes.rows.length === 0) {
        const err = new Error(`Payroll record #${payrollId} not found.`)
        ;(err as any).statusCode = 404
        throw err
      }
      const p = pRes.rows[0]
      const breakdown = p.breakdown && typeof p.breakdown === 'object' ? { ...p.breakdown } : {}
      const draftMeta = breakdown.draftMeta && typeof breakdown.draftMeta === 'object' ? breakdown.draftMeta : {}
      const workflow = breakdown.workflow && typeof breakdown.workflow === 'object' ? { ...breakdown.workflow } : {}

      const incomingDoc = payload.document && typeof payload.document === 'object' ? payload.document : {}
      const now = new Date().toISOString()
      const year = new Date().getFullYear()
      const padId = String(payrollId).padStart(4, '0')
      const payRef = `PAY-DB-${payrollId}`
      const fundCode = incomingDoc.fund || draftMeta.fundSource || p.fund_code || 'F01'
      const docType: 'ORAS' | 'BURAS' =
        incomingDoc.type === 'BURAS' || payload.type === 'BURAS' || (fundCode !== 'F01' && p.slip_type_code === 'BURAS')
          ? 'BURAS'
          : 'ORAS'
      const action = payload.action === 'DRAFT' ? 'DRAFT' : 'FORWARD'
      const slipNo =
        String(incomingDoc.reference || payload.reference || `${docType}-${year}-${padId}`).trim()
      const amount = Math.round((Number(incomingDoc.amount ?? payload.amount ?? p.net_pay) || 0) * 100) / 100
      const particulars =
        String(
          incomingDoc.particulars ||
            payload.particulars ||
            `${docType} for ${draftMeta.payrollTypeName || p.employment_type} (${p.period_label})`,
        ).trim()

      const schedSt = await getStatusId(client, 'DISBURSEMENT', 'SCHEDULED')

      // Check if obligation_slip already exists for this payroll_id
      const existingSlip = await client.query(
        `SELECT * FROM obligation_slips WHERE payroll_id = $1 ORDER BY id DESC LIMIT 1`,
        [payrollId],
      )
      let slipId: number
      if (existingSlip.rows.length > 0) {
        const upd = await client.query(
          `UPDATE obligation_slips
           SET slip_no = $1, amount = $2, status_id = $3
           WHERE id = $4
           RETURNING id`,
          [slipNo, amount, schedSt, existingSlip.rows[0].id],
        )
        slipId = Number(upd.rows[0].id)
      } else {
        const ins = await client.query(
          `INSERT INTO obligation_slips (payroll_id, slip_no, amount, status_id)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (slip_no) DO UPDATE SET amount = EXCLUDED.amount, status_id = EXCLUDED.status_id
           RETURNING id`,
          [payrollId, slipNo, amount, schedSt],
        )
        slipId = Number(ins.rows[0].id)
      }

      const prevDoc = workflow.budgetDoc && typeof workflow.budgetDoc === 'object' ? workflow.budgetDoc : {}
      const revision = Number(incomingDoc.revision) || Number(prevDoc.revision) || 1
      const ccName = workflow.costCenterPayroll?.costCenterName || p.cost_center_name || p.office_name || 'Assigned Cost Center'
      const ccId = workflow.costCenterPayroll?.costCenterId || 'DEMO-CC-ALPHA'
      const routingInstanceId =
        action === 'FORWARD'
          ? incomingDoc.routingInstanceId || `BUD-ROUTE-${payrollId}-R${revision}-${Date.now()}`
          : incomingDoc.routingInstanceId || prevDoc.routingInstanceId

      const savedDoc: Record<string, any> = {
        ...prevDoc,
        ...incomingDoc,
        id: incomingDoc.id || prevDoc.id || `BUD-DOC-${payrollId}`,
        obligationSlipId: slipId,
        reference: slipNo,
        type: docType,
        payrollId: payRef,
        payrollReference: payRef,
        sourceSnapshotVersion: incomingDoc.sourceSnapshotVersion || prevDoc.sourceSnapshotVersion || 'v1',
        fund: fundCode,
        amount,
        particulars,
        notes: incomingDoc.notes ?? payload.notes ?? prevDoc.notes ?? '',
        supportReferences:
          Array.isArray(incomingDoc.supportReferences) && incomingDoc.supportReferences.length > 0
            ? incomingDoc.supportReferences
            : payload.supportReferences || prevDoc.supportReferences || [`${payRef}-v1`],
        preparedBy: incomingDoc.preparedBy || prevDoc.preparedBy || actorUser.name,
        createdAt: incomingDoc.createdAt || prevDoc.createdAt || now,
        updatedAt: now,
        revision,
        stage: action === 'FORWARD' ? 'Awaiting Cost Center Approval' : 'Draft',
        currentHolder: action === 'FORWARD' ? ccName : 'Budget Office',
        requiredCostCenterIds:
          Array.isArray(incomingDoc.requiredCostCenterIds) && incomingDoc.requiredCostCenterIds.length > 0
            ? incomingDoc.requiredCostCenterIds
            : [ccId],
        routingInstanceId,
        revisions:
          Array.isArray(incomingDoc.revisions) && incomingDoc.revisions.length > 0
            ? incomingDoc.revisions
            : [
                ...(Array.isArray(prevDoc.revisions) ? prevDoc.revisions : []),
                {
                  id: `BUD-DOC-${payrollId}-R${revision}`,
                  revision,
                  amount,
                  particulars,
                  notes: incomingDoc.notes ?? payload.notes ?? '',
                  updatedBy: actorUser.name,
                  updatedAt: now,
                },
              ],
        events:
          Array.isArray(incomingDoc.events) && incomingDoc.events.length > 0
            ? incomingDoc.events
            : [
                ...(Array.isArray(prevDoc.events) ? prevDoc.events : []),
                {
                  id: `BUD-DOC-${payrollId}-${action}-${Date.now()}`,
                  action:
                    action === 'FORWARD'
                      ? 'Budget document marked for approval'
                      : 'Budget document draft saved',
                  actor: actorUser.name,
                  office: 'Budget Office',
                  recordedAt: now,
                  revision,
                },
              ],
        demo: true,
      }

      if (action === 'FORWARD') {
        await ensureWorkflowStep(
          client,
          docType,
          1,
          'Cost Center Signatory',
          true,
          `Cost Center ${docType} Approval`,
        )

        const pendSt = await getStatusId(client, 'APPROVAL', 'PENDING')
        const existingReq = await client.query(
          `SELECT id FROM approval_requests
           WHERE document_type = $1 AND entity_type = 'OBLIGATION_SLIP' AND entity_id = $2
           ORDER BY id DESC LIMIT 1`,
          [docType, slipId],
        )
        if (existingReq.rows.length > 0) {
          await client.query(
            `UPDATE approval_requests
             SET current_step = 1, status_id = $1, requested_by = $2
             WHERE id = $3`,
            [pendSt, actorUser.id, existingReq.rows[0].id],
          )
        } else {
          await client.query(
            `INSERT INTO approval_requests (document_type, entity_type, entity_id, current_step, status_id, requested_by)
             VALUES ($1, 'OBLIGATION_SLIP', $2, 1, $3, $4)`,
            [docType, slipId, pendSt, actorUser.id],
          )
        }

        // Clear any previous return state on costCenterBudget so Stage 8 sees Pending cleanly
        workflow.stage = 'AWAITING_CC_BUDGET_APPROVAL'
        workflow.costCenterBudget = {
          ...(workflow.costCenterBudget || {}),
          state: 'Pending',
          routingInstanceId,
        }

        await notifyRoleUsers(
          client,
          'Cost Center Signatory',
          `New ${docType} Approval Request`,
          `${docType} ${slipNo} (${p.period_label}) prepared by Budget Office (${actorUser.name}) is awaiting Cost Center approval.`,
          'OBLIGATION_SLIP',
          slipId,
        )
      } else {
        workflow.stage = 'BUDGET_DRAFT'
      }

      workflow.budgetDoc = savedDoc
      breakdown.workflow = workflow

      await client.query(
        `UPDATE payrolls SET breakdown = $1::jsonb, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
        [JSON.stringify(breakdown), payrollId],
      )

      await auditService.logAction(
        actorUser.id,
        `Stage 7 (${action}): ${docType} ${slipNo} saved for ${payRef}`,
        { payrollId, slipId, docType, slipNo, amount, action },
        ip || null,
        'OBLIGATION_SLIP',
        slipId,
      )

      await client.query('COMMIT')
      return { obligationSlipId: slipId, document: savedDoc, workflow }
    } catch (err) {
      await client.query('ROLLBACK')
      throw err
    } finally {
      client.release()
    }
  },

  async updateDvWorkflow(
    payrollId: number,
    payload: {
      action: 'CHECK' | 'FORWARD_ACCOUNTANT'
      activeRoutingInstance?: string
      remarks?: string
    },
    actorUser: AuthPayload,
    ip?: string | null,
  ): Promise<{ dvId: number; dvNo: string; workflow: Record<string, any> }> {
    const action = payload.action
    if (!action || !['CHECK', 'FORWARD_ACCOUNTANT'].includes(action)) {
      const err = new Error("DV action must be 'CHECK' or 'FORWARD_ACCOUNTANT'.")
      ;(err as any).statusCode = 400
      throw err
    }

    const client = await pool.connect()
    try {
      await client.query('BEGIN')

      const pRes = await client.query(
        `SELECT p.*, f.code AS fund_code
         FROM payrolls p
         JOIN funds f ON f.id = p.fund_id
         WHERE p.id = $1
         FOR UPDATE OF p`,
        [payrollId],
      )
      if (pRes.rows.length === 0) {
        const err = new Error(`Payroll record #${payrollId} not found.`)
        ;(err as any).statusCode = 404
        throw err
      }
      const p = pRes.rows[0]
      const breakdown = p.breakdown && typeof p.breakdown === 'object' ? { ...p.breakdown } : {}
      const workflow = breakdown.workflow && typeof breakdown.workflow === 'object' ? { ...breakdown.workflow } : {}
      const now = new Date().toISOString()
      const year = new Date().getFullYear()
      const padId = String(payrollId).padStart(4, '0')
      const payRef = `PAY-DB-${payrollId}`
      const netPay = Math.round((parseFloat(p.net_pay) || 0) * 100) / 100

      // Ensure obligation_slip + disbursement_voucher exist
      let slipRes = await client.query(
        `SELECT * FROM obligation_slips WHERE payroll_id = $1 ORDER BY id DESC LIMIT 1`,
        [payrollId],
      )
      const schedSt = await getStatusId(client, 'DISBURSEMENT', 'SCHEDULED')
      let slip = slipRes.rows[0]
      if (!slip) {
        const slipNo = workflow.budgetDoc?.reference || `ORAS-${year}-${padId}`
        const ins = await client.query(
          `INSERT INTO obligation_slips (payroll_id, slip_no, amount, status_id)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (slip_no) DO UPDATE SET amount = EXCLUDED.amount
           RETURNING *`,
          [payrollId, slipNo, netPay, schedSt],
        )
        slip = ins.rows[0]
      }

      let dvRes = await client.query(
        `SELECT * FROM disbursement_vouchers WHERE obligation_slip_id = $1 ORDER BY id DESC LIMIT 1`,
        [slip.id],
      )
      let dvRow = dvRes.rows[0]
      if (!dvRow) {
        const dvNo = workflow.dv?.id || `DV-${year}-${padId}`
        const ins = await client.query(
          `INSERT INTO disbursement_vouchers (obligation_slip_id, dv_no, amount, dv_date, status_id)
           VALUES ($1, $2, $3, CURRENT_DATE, $4)
           ON CONFLICT (obligation_slip_id) DO UPDATE SET amount = EXCLUDED.amount
           RETURNING *`,
          [slip.id, dvNo, netPay, schedSt],
        )
        dvRow = ins.rows[0]
      }

      const dvState = workflow.dv && typeof workflow.dv === 'object' ? { ...workflow.dv } : {}
      dvState.id = dvRow.dv_no
      dvState.dbDvId = Number(dvRow.id)
      dvState.payrollId = payRef
      dvState.accountantRouteConfigured = true
      dvState.chancellorRouteConfigured = true
      dvState.generatedAt = dvState.generatedAt || now
      dvState.preparedBy = dvState.preparedBy || actorUser.name
      dvState.currentRevision = Number(dvState.currentRevision) || 1
      dvState.events = Array.isArray(dvState.events) ? [...dvState.events] : []

      if (action === 'CHECK') {
        dvState.stage = 'Checked — Ready to Forward'
        dvState.currentHolder = 'Accounting Section'
        dvState.checkedBy = actorUser.name
        dvState.checkedAt = now
        dvState.events.push({
          id: `DV-CHECK-${Date.now()}`,
          at: now,
          office: 'Accounting Section',
          user: actorUser.name,
          action: 'Marked DV as checked',
          remarks: payload.remarks || 'Accounting reviewed DV details, payroll totals, and supporting documents.',
        })
        workflow.stage = 'DV_CHECKED'
      } else {
        // FORWARD_ACCOUNTANT
        const nextRev = dvState.returnInfo ? dvState.currentRevision + 1 : dvState.currentRevision
        const routing =
          payload.activeRoutingInstance || `${dvRow.dv_no}-ACCOUNTANT-ROUTE-R${nextRev}-${Date.now()}`
        dvState.currentRevision = nextRev
        dvState.checkedBy = dvState.checkedBy || actorUser.name
        dvState.checkedAt = dvState.checkedAt || now
        dvState.forwardedAt = now
        dvState.activeRoutingInstance = routing
        dvState.stage = 'Awaiting Accountant Review'
        dvState.currentHolder = 'Accountant'
        dvState.events.push({
          id: `DV-FORWARD-${Date.now()}`,
          at: now,
          office: 'Accounting Section',
          user: actorUser.name,
          action: 'Forwarded DV to Accountant',
          remarks: payload.remarks || 'Checked Disbursement Voucher forwarded for Accountant certification.',
        })
        workflow.stage = 'AWAITING_ACCOUNTANT_REVIEW'

        await ensureWorkflowStep(client, 'DV', 1, 'Accountant', false, 'Accountant DV Certification')
        await ensureWorkflowStep(client, 'DV', 2, 'Office of the Chancellor', false, 'Chancellor Final Approval')

        const pendSt = await getStatusId(client, 'APPROVAL', 'PENDING')
        const existingReq = await client.query(
          `SELECT id FROM approval_requests
           WHERE document_type = 'DV' AND entity_type = 'DISBURSEMENT_VOUCHER' AND entity_id = $1
           ORDER BY id DESC LIMIT 1`,
          [dvRow.id],
        )
        if (existingReq.rows.length > 0) {
          await client.query(
            `UPDATE approval_requests
             SET current_step = 1, status_id = $1, requested_by = $2
             WHERE id = $3`,
            [pendSt, actorUser.id, existingReq.rows[0].id],
          )
        } else {
          await client.query(
            `INSERT INTO approval_requests (document_type, entity_type, entity_id, current_step, status_id, requested_by)
             VALUES ('DV', 'DISBURSEMENT_VOUCHER', $1, 1, $2, $3)`,
            [dvRow.id, pendSt, actorUser.id],
          )
        }

        await notifyRoleUsers(
          client,
          'Accountant',
          dvState.returnInfo ? 'DV Resubmitted' : 'New DV for Review',
          `Disbursement Voucher ${dvRow.dv_no} (${p.period_label}) was checked and forwarded by Accounting (${actorUser.name}) for Accountant certification.`,
          'DISBURSEMENT_VOUCHER',
          Number(dvRow.id),
        )
      }

      workflow.dv = dvState
      breakdown.workflow = workflow
      await client.query(
        `UPDATE payrolls SET breakdown = $1::jsonb, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
        [JSON.stringify(breakdown), payrollId],
      )

      await auditService.logAction(
        actorUser.id,
        `Stage 9 (${action}): DV ${dvRow.dv_no} updated for ${payRef}`,
        { payrollId, dvId: Number(dvRow.id), dvNo: dvRow.dv_no, action, stage: dvState.stage },
        ip || null,
        'DISBURSEMENT_VOUCHER',
        Number(dvRow.id),
      )

      await client.query('COMMIT')
      return { dvId: Number(dvRow.id), dvNo: dvRow.dv_no, workflow }
    } catch (err) {
      await client.query('ROLLBACK')
      throw err
    } finally {
      client.release()
    }
  },

  async releaseDisbursement(
    payrollId: number,
    actingUserId?: number | null,
    ip?: string | null,
    payload?: {
      adaAdcaNumber?: string
      method?: string
      releaseEvent?: Record<string, any>
      auditEvent?: Record<string, any>
      acknowledgments?: Record<string, any>
    },
    actorUser?: AuthPayload,
  ): Promise<DisbursementRecord> {
    const res = await pool.query(`${PAYROLL_DETAIL_SQL} WHERE p.id = $1`, [payrollId])
    if (res.rows.length === 0) throw new Error(`Payroll record #${payrollId} not found.`)
    const b = res.rows[0]

    const journal = disbursementService.generateJournalEntry(b)
    const year = new Date().getFullYear()
    const padId = String(payrollId).padStart(4, '0')
    const defaultSlipNo = `OBL-${year}-${padId}`
    const defaultDvNo = `DV-${year}-${padId}`
    const jevNo = `JEV-${year}-${padId}`
    const requestedAdaNo = payload?.adaAdcaNumber?.trim() || `ADA-${year}-${padId}`
    const lbFile = `LB_PAYROLL_${year}_${padId}.txt`
    const now = new Date().toISOString()

    const client = await pool.connect()
    try {
      await client.query('BEGIN')

      const relDisbSt = await getStatusId(client, 'DISBURSEMENT', 'RELEASED')
      const disbPaySt = await getStatusId(client, 'PAYROLL', 'DISBURSED')
      const actorId =
        actingUserId ||
        actorUser?.id ||
        Number((await client.query(`SELECT id FROM users ORDER BY id ASC LIMIT 1`)).rows[0].id)

      // Lock payroll row for breakdown update
      const pLock = await client.query(`SELECT breakdown, period_label FROM payrolls WHERE id = $1 FOR UPDATE`, [
        payrollId,
      ])
      const breakdown =
        pLock.rows[0]?.breakdown && typeof pLock.rows[0].breakdown === 'object'
          ? { ...pLock.rows[0].breakdown }
          : {}
      const draftMeta = breakdown.draftMeta && typeof breakdown.draftMeta === 'object' ? breakdown.draftMeta : {}
      const workflow = breakdown.workflow && typeof breakdown.workflow === 'object' ? { ...breakdown.workflow } : {}

      // 1. Update existing obligation_slip for this payroll OR insert default
      const existingSlip = await client.query(
        `SELECT id, slip_no FROM obligation_slips WHERE payroll_id = $1 ORDER BY id DESC LIMIT 1`,
        [payrollId],
      )
      let osId: number
      if (existingSlip.rows.length > 0) {
        await client.query(`UPDATE obligation_slips SET status_id = $1 WHERE id = $2`, [
          relDisbSt,
          existingSlip.rows[0].id,
        ])
        osId = Number(existingSlip.rows[0].id)
      } else {
        const slipNo = workflow.budgetDoc?.reference || defaultSlipNo
        const osRes = await client.query(
          `INSERT INTO obligation_slips (payroll_id, slip_no, amount, status_id)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (slip_no) DO UPDATE SET status_id = EXCLUDED.status_id
           RETURNING id`,
          [payrollId, slipNo, b.total_gross, relDisbSt],
        )
        osId = Number(osRes.rows[0].id)
      }

      // 2. Update or insert disbursement_voucher
      const existingDv = await client.query(
        `SELECT id, dv_no FROM disbursement_vouchers WHERE obligation_slip_id = $1 ORDER BY id DESC LIMIT 1`,
        [osId],
      )
      let dvId: number
      let dvNo: string
      if (existingDv.rows.length > 0) {
        await client.query(`UPDATE disbursement_vouchers SET status_id = $1 WHERE id = $2`, [
          relDisbSt,
          existingDv.rows[0].id,
        ])
        dvId = Number(existingDv.rows[0].id)
        dvNo = existingDv.rows[0].dv_no
      } else {
        dvNo = workflow.dv?.id || defaultDvNo
        const dvRes = await client.query(
          `INSERT INTO disbursement_vouchers (obligation_slip_id, dv_no, amount, dv_date, status_id)
           VALUES ($1, $2, $3, CURRENT_DATE, $4)
           ON CONFLICT (obligation_slip_id) DO UPDATE SET status_id = EXCLUDED.status_id
           RETURNING id, dv_no`,
          [osId, dvNo, b.total_net, relDisbSt],
        )
        dvId = Number(dvRes.rows[0].id)
        dvNo = dvRes.rows[0].dv_no
      }

      // 3. Upsert journal_entry + lines
      const jeRes = await client.query(
        `INSERT INTO journal_entries (disbursement_voucher_id, jev_no, entry_date, particulars, prepared_by)
         VALUES ($1, $2, CURRENT_DATE, $3, $4)
         ON CONFLICT (disbursement_voucher_id) DO UPDATE SET particulars = EXCLUDED.particulars
         RETURNING id`,
        [dvId, jevNo, `Payroll disbursement for batch ${b.batch_no}`, actorId],
      )
      const jeId = Number(jeRes.rows[0].id)
      await client.query(`DELETE FROM journal_entry_lines WHERE journal_entry_id = $1`, [jeId])
      for (const line of journal.lines) {
        await client.query(
          `INSERT INTO journal_entry_lines (journal_entry_id, account_code, account_title, debit, credit)
           VALUES ($1, $2, $3, $4, $5)`,
          [jeId, line.accountCode, line.accountTitle, line.debit, line.credit],
        )
      }

      // 4. Upsert ada_form & bank_upload_file (checking existing by payroll_id first)
      const empCount = Array.isArray(draftMeta.rows) && draftMeta.rows.length > 0 ? draftMeta.rows.length : 1
      const existingAda = await client.query(
        `SELECT id, ada_no FROM ada_forms WHERE payroll_id = $1 ORDER BY id DESC LIMIT 1`,
        [payrollId],
      )
      let adaId: number
      let finalAdaNo = requestedAdaNo
      if (existingAda.rows.length > 0) {
        finalAdaNo = existingAda.rows[0].ada_no
        await client.query(
          `UPDATE ada_forms SET status_id = $1, generated_at = CURRENT_TIMESTAMP WHERE id = $2`,
          [relDisbSt, existingAda.rows[0].id],
        )
        adaId = Number(existingAda.rows[0].id)
      } else {
        const adaRes = await client.query(
          `INSERT INTO ada_forms (payroll_id, form_type, ada_no, total_amount, file_path, status_id)
           VALUES ($1, 'ADA', $2, $3, $4, $5)
           ON CONFLICT (ada_no) DO UPDATE SET status_id = EXCLUDED.status_id
           RETURNING id, ada_no`,
          [payrollId, requestedAdaNo, b.total_net, `/uploads/${requestedAdaNo}.pdf`, relDisbSt],
        )
        adaId = Number(adaRes.rows[0].id)
        finalAdaNo = adaRes.rows[0].ada_no
      }
      await client.query(
        `INSERT INTO bank_upload_files (ada_id, file_name, record_count, total_amount)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (ada_id) DO UPDATE SET file_name = EXCLUDED.file_name, record_count = EXCLUDED.record_count, total_amount = EXCLUDED.total_amount`,
        [adaId, lbFile, empCount, b.total_net],
      )

      // 5. Update payroll status to DISBURSED + persist Stage 12 release metadata in breakdown.workflow
      const cashierName = actorUser?.name || payload?.releaseEvent?.cashierName || 'Cashier Office'
      const cashierUserId = actorUser?.accountId || actorUser?.username || payload?.releaseEvent?.cashierUserId || `USR-${actorId}`
      const payRef = `PAY-DB-${payrollId}`
      const releaseEvent = payload?.releaseEvent || {
        id: `${payRef}-RELEASE-${now}`,
        payrollId: payRef,
        cashierUserId,
        cashierName,
        releasedAt: now,
        previousStatus: 'Approved / Awaiting Cashier Release',
        nextStatus: 'Released',
        documentBundleId: workflow.dv?.downstreamBundle?.id || `${dvNo}-DOWNSTREAM-R1`,
        acknowledgments: {
          documentsReviewed: true,
          signaturesHandledExternally: true,
          landBankHandledExternally: true,
          finalConfirmation: true,
        },
      }
      const auditEvent = payload?.auditEvent || {
        id: `${releaseEvent.id}-AUDIT`,
        actorUserId: cashierUserId,
        actorName: cashierName,
        actorRole: 'Cashier',
        payrollId: payRef,
        action: 'Payroll Released',
        recordedAt: now,
        result: `Payroll ${payRef} marked Released (ADA ${finalAdaNo}) and payslips published in PostgreSQL.`,
        demo: true,
      }

      const dvState = workflow.dv && typeof workflow.dv === 'object' ? { ...workflow.dv } : { id: dvNo, payrollId: payRef }
      dvState.releaseStatus = 'Released'
      dvState.currentHolder = 'Cashier Office — Released'
      dvState.events = [
        ...(Array.isArray(dvState.events) ? dvState.events : []),
        {
          id: releaseEvent.id,
          at: now,
          office: 'Cashier Office',
          user: cashierName,
          action: 'Payroll marked Released',
          remarks: `Disbursement released (ADA ${finalAdaNo}) and official employee payslips published.`,
        },
      ]

      workflow.stage = 'RELEASED'
      workflow.dv = dvState
      workflow.cashierRelease = {
        releasedAt: now,
        releasedBy: cashierName,
        cashierUserId,
        adaAdcaNumber: finalAdaNo,
        method: payload?.method || 'ADA',
        releaseEvent,
        auditEvent,
      }
      breakdown.workflow = workflow

      await client.query(
        `UPDATE payrolls
         SET status_id = $1, breakdown = $2::jsonb, updated_at = CURRENT_TIMESTAMP
         WHERE id = $3`,
        [disbPaySt, JSON.stringify(breakdown), payrollId],
      )

      // 6. Publish payslip row for this payroll in PostgreSQL `payslips`
      await client.query(
        `INSERT INTO payslips (payroll_id, published_at)
         VALUES ($1, CURRENT_TIMESTAMP)
         ON CONFLICT (payroll_id) DO UPDATE SET published_at = EXCLUDED.published_at`,
        [payrollId],
      )

      // 7. Insert real PostgreSQL notifications for every employee included in this payroll
      const includedEmployeeNos = new Set<string>()
      if (b.employee_no) includedEmployeeNos.add(String(b.employee_no))
      if (Array.isArray(draftMeta.rows)) {
        for (const r of draftMeta.rows) {
          if (r?.employeeId) includedEmployeeNos.add(String(r.employeeId))
        }
      }
      if (includedEmployeeNos.size > 0) {
        const empUsersRes = await client.query(
          `SELECT DISTINCT u.id
           FROM users u
           JOIN employees e ON e.id = u.employee_id
           WHERE e.employee_no = ANY($1::text[]) AND u.is_active = TRUE`,
          [Array.from(includedEmployeeNos)],
        )
        for (const uRow of empUsersRes.rows) {
          await client.query(
            `INSERT INTO notifications (user_id, title, message, entity_type, entity_id, is_read)
             VALUES ($1, $2, $3, 'PAYSLIP', $4, FALSE)`,
            [
              Number(uRow.id),
              'Payroll Released — Payslip Available',
              `Payroll ${payRef} (${b.period_label}) has been released by the Cashier Office. Your official payslip is now available in My Payslips.`,
              payrollId,
            ],
          )
        }
      }

      await auditService.logAction(
        actorId,
        `Stage 12: Released disbursement & published payslip for payroll #${payrollId}`,
        { payrollId, dvNo, adaNo: finalAdaNo, amount: b.total_net },
        ip || null,
        'DISBURSEMENT_VOUCHER',
        dvId,
      )

      await client.query('COMMIT')
      return (await disbursementService.findByPayroll(payrollId))!
    } catch (err) {
      await client.query('ROLLBACK')
      throw err
    } finally {
      client.release()
    }
  },
}
