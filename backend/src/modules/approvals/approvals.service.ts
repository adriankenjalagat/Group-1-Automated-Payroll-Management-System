import { pool } from '../../config/db'
import { auditService } from '../audit/audit.service'
import type { UserRole } from '../../middleware/auth'

export type ApprovalStage =
  | 'Cost Center Signatory'
  | 'HR Office'
  | 'Accounting'
  | 'Accountant'
  | 'Budget Office'
  | 'Office of the Chancellor'

export interface ApprovalStep {
  id: number
  payrollId: number
  documentType?: string
  stage: string
  status: 'Pending' | 'Approved' | 'Rejected' | 'Returned'
  approverId?: number | null
  approverRole?: string
  approverName?: string
  costCenter?: string
  remarks?: string
  action?: string
  sequence?: number
  updatedAt: string
}

export interface ApprovalRouteRule {
  id: number
  payrollTypeId: string
  fundSource: string
  costCenter: string
  stageName: string
  sequenceOrder: number
  requiredRole: string
  isActive: boolean
}

function roundMoney(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100
}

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
  if (fallback.rows.length === 0) {
    throw new Error(`Status lookup missing for ${category}/${code}.`)
  }
  return Number(fallback.rows[0].id)
}

async function ensureWorkflowStep(
  client: any,
  documentType: 'PAYROLL' | 'ORAS' | 'BURAS' | 'DV' | 'ADA' | 'ADCA',
  stepOrder: number,
  role: UserRole,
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

export async function notifyRoleUsers(
  client: any,
  role: UserRole,
  title: string,
  message: string,
  entityType: string,
  entityId: number,
): Promise<void> {
  try {
    const usersRes = await client.query(
      `SELECT id FROM users WHERE role = $1 AND is_active = TRUE`,
      [role],
    )
    for (const row of usersRes.rows) {
      await client.query(
        `INSERT INTO notifications (user_id, title, message, entity_type, entity_id, is_read)
         VALUES ($1, $2, $3, $4, $5, FALSE)`,
        [Number(row.id), title, message, entityType, entityId],
      )
    }
  } catch (err) {
    console.warn(`[approvalsService] Non-blocking notification insert failed for role ${role}:`, err)
  }
}

async function checkCostCenterSignatoryAccess(
  client: any,
  costCenterId: number,
  docType: 'PAYROLL' | 'ORAS' | 'BURAS',
  actorUser: { id: number; roles: UserRole[] },
): Promise<void> {
  if (actorUser.roles.includes('System Administrator')) return
  const configured = await client.query(
    `SELECT user_id
     FROM cost_center_signatories
     WHERE cost_center_id = $1 AND document_type = $2 AND is_active = TRUE`,
    [costCenterId, docType],
  )
  if (configured.rows.length > 0) {
    const allowed = configured.rows.some((r: any) => Number(r.user_id) === actorUser.id)
    if (!allowed) {
      const err = new Error(`Forbidden: You are not an assigned ${docType} signatory for this cost center.`)
      ;(err as any).statusCode = 403
      throw err
    }
  }
}

export async function getApprovalRoute(
  _payrollTypeId: string,
  _fundSource: string,
  _costCenter: string,
  clientOrPool?: any,
): Promise<ApprovalRouteRule[]> {
  const q = clientOrPool || pool
  const res = await q.query(
    `SELECT w.id, w.step_order, w.step_name, w.role AS required_role
     FROM workflows w
     WHERE w.document_type = 'PAYROLL'
     ORDER BY w.step_order ASC`,
  )
  return res.rows.map((r: any) => ({
    id: Number(r.id),
    payrollTypeId: '*',
    fundSource: '*',
    costCenter: '*',
    stageName: r.step_name,
    sequenceOrder: Number(r.step_order),
    requiredRole: r.required_role,
    isActive: true,
  }))
}

export const approvalsService = {
  async findAll(payrollId?: number): Promise<ApprovalStep[]> {
    let queryText = `
      SELECT aa.id,
             ar.document_type,
             COALESCE(
               CASE WHEN ar.entity_type = 'PAYROLL' THEN ar.entity_id END,
               os_direct.payroll_id,
               os_dv.payroll_id
             ) AS payroll_id,
             w.step_name AS stage,
             w.step_order AS sequence,
             aa.action,
             aa.acted_by AS approver_id,
             w.role AS approver_role,
             COALESCE(
               NULLIF(TRIM(CONCAT_WS(' ', e.first_name, e.last_name)), ''),
               u.username
             ) AS approver_name,
             cc.name AS cost_center,
             aa.remarks,
             aa.acted_at AS updated_at
      FROM approval_actions aa
      JOIN approval_requests ar ON ar.id = aa.request_id
      JOIN workflows w ON w.id = aa.workflow_id
      LEFT JOIN users u ON u.id = aa.acted_by
      LEFT JOIN employees e ON e.id = u.employee_id
      LEFT JOIN obligation_slips os_direct
        ON ar.entity_type = 'OBLIGATION_SLIP' AND os_direct.id = ar.entity_id
      LEFT JOIN disbursement_vouchers dv
        ON ar.entity_type = 'DISBURSEMENT_VOUCHER' AND dv.id = ar.entity_id
      LEFT JOIN obligation_slips os_dv ON os_dv.id = dv.obligation_slip_id
      LEFT JOIN payrolls p
        ON p.id = COALESCE(
          CASE WHEN ar.entity_type = 'PAYROLL' THEN ar.entity_id END,
          os_direct.payroll_id,
          os_dv.payroll_id
        )
      LEFT JOIN cost_centers cc ON cc.id = p.cost_center_id
      WHERE 1 = 1
    `
    const params: any[] = []
    if (payrollId) {
      queryText += `
        AND COALESCE(
          CASE WHEN ar.entity_type = 'PAYROLL' THEN ar.entity_id END,
          os_direct.payroll_id,
          os_dv.payroll_id
        ) = $1
      `
      params.push(payrollId)
    }
    queryText += ` ORDER BY aa.acted_at ASC, aa.id ASC`

    const res = await pool.query(queryText, params)
    return res.rows.map((row: any) => ({
      id: Number(row.id),
      payrollId: Number(row.payroll_id || 0),
      documentType: row.document_type,
      stage: row.stage,
      status:
        row.action === 'APPROVE'
          ? 'Approved'
          : row.action === 'RETURN'
            ? 'Returned'
            : row.action === 'REJECT'
              ? 'Rejected'
              : 'Pending',
      approverId: row.approver_id ? Number(row.approver_id) : null,
      approverRole: row.approver_role,
      approverName: row.approver_name,
      costCenter: row.cost_center,
      remarks: row.remarks,
      action: row.action,
      sequence: Number(row.sequence),
      updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString(),
    }))
  },

  async findByPayroll(payrollId: number): Promise<ApprovalStep[]> {
    return approvalsService.findAll(payrollId)
  },

  async getRoutes(_filters?: {
    payrollTypeId?: string
    fundSource?: string
    costCenter?: string
  }): Promise<ApprovalRouteRule[]> {
    return getApprovalRoute('*', '*', '*')
  },

  async createRoute(data: {
    payrollTypeId?: string
    fundSource?: string
    costCenter?: string
    stageName: string
    sequenceOrder: number
    requiredRole: string
  }): Promise<ApprovalRouteRule> {
    const res = await pool.query(
      `INSERT INTO workflows (name, document_type, step_order, role, use_cost_center_signatory, step_name)
       VALUES ('Default Payroll Approval Route', 'PAYROLL', $1, $2, $3, $4)
       ON CONFLICT (document_type, step_order)
       DO UPDATE SET role = EXCLUDED.role, step_name = EXCLUDED.step_name
       RETURNING id, step_order, step_name`,
      [
        data.sequenceOrder,
        data.requiredRole,
        data.requiredRole === 'Cost Center Signatory',
        data.stageName,
      ],
    )

    return {
      id: Number(res.rows[0].id),
      payrollTypeId: data.payrollTypeId || '*',
      fundSource: data.fundSource || '*',
      costCenter: data.costCenter || '*',
      stageName: res.rows[0].step_name,
      sequenceOrder: Number(res.rows[0].step_order),
      requiredRole: data.requiredRole,
      isActive: true,
    }
  },

  async deactivateRoute(id: number): Promise<boolean> {
    const res = await pool.query(`DELETE FROM workflows WHERE id = $1 RETURNING id`, [id])
    return res.rows.length > 0
  },

  async validateAllStagesApproved(
    payrollId: number,
    clientOrPool?: any,
  ): Promise<{ valid: boolean; route: ApprovalRouteRule[]; approvals: ApprovalStep[] }> {
    const q = clientOrPool || pool

    const pRes = await q.query(
      `SELECT p.id, st.code AS status_code, p.breakdown
       FROM payrolls p
       JOIN statuses st ON st.id = p.status_id
       WHERE p.id = $1`,
      [payrollId],
    )
    if (pRes.rows.length === 0) {
      const err = new Error(`Payroll record #${payrollId} not found.`)
      ;(err as any).statusCode = 404
      throw err
    }
    const payrollRow = pRes.rows[0]
    if (payrollRow.status_code === 'REJECTED' || payrollRow.status_code === 'RETURNED') {
      const err = new Error(`Cannot lock payroll #${payrollId}: status is ${payrollRow.status_code}.`)
      ;(err as any).statusCode = 400
      throw err
    }

    const route = await getApprovalRoute('*', '*', '*', q)
    const approvals = await approvalsService.findAll(payrollId)

    const workflow = payrollRow.breakdown?.workflow
    if (workflow?.costCenterPayroll?.state === 'Approved') {
      return { valid: true, route, approvals }
    }

    const latestByStage = new Map<string, ApprovalStep>()
    for (const step of approvals) {
      latestByStage.set(step.stage, step)
    }

    for (const r of route) {
      const latest = latestByStage.get(r.stageName)
      if (!latest || latest.status !== 'Approved') {
        const err = new Error(
          `Cannot lock payroll #${payrollId}: stage "${r.stageName}" is incomplete (${latest?.status || 'Not Started'}).`,
        )
        ;(err as any).statusCode = 400
        throw err
      }
    }

    return { valid: true, route, approvals }
  },

  async processDecision(params: {
    payrollId: number
    decision: 'Approved' | 'Returned' | 'Rejected'
    remarks?: string
    documentType?: 'PAYROLL' | 'ORAS' | 'BURAS' | 'DV'
    stage?: 'COST_CENTER_PAYROLL' | 'COST_CENTER_BUDGET' | 'ACCOUNTANT' | 'CHANCELLOR'
    decisionPayload?: Record<string, any>
    actorUser: {
      id: number
      accountId?: string
      name: string
      username: string
      roles: UserRole[]
      office: string
      costCenter?: string
    }
    costCenter?: string
    ip?: string | null
  }): Promise<{ step: ApprovalStep; nextStage: string; readyForDv: boolean; workflow?: any }> {
    const { payrollId, decision, remarks, actorUser, ip, decisionPayload } = params

    if ((decision === 'Returned' || decision === 'Rejected') && (!remarks || !remarks.trim())) {
      const err = new Error(`Remarks are required when returning or rejecting a submission.`)
      ;(err as any).statusCode = 400
      throw err
    }

    const client = await pool.connect()
    try {
      await client.query('BEGIN')

      const payrollRes = await client.query(
        `SELECT p.*,
                cc.name AS cost_center_name,
                o.name AS office_name,
                f.code AS fund_code,
                slt.code AS slip_type_code,
                st.code AS status_code,
                e.employee_no,
                TRIM(CONCAT_WS(' ', e.first_name, e.middle_name, e.last_name)) AS employee_name
         FROM payrolls p
         JOIN cost_centers cc ON cc.id = p.cost_center_id
         JOIN offices o ON o.id = p.office_id
         JOIN funds f ON f.id = p.fund_id
         JOIN slip_types slt ON slt.id = f.slip_type_id
         JOIN statuses st ON st.id = p.status_id
         JOIN appointments a ON a.id = p.appointment_id
         JOIN employees e ON e.id = a.employee_id
         WHERE p.id = $1
         FOR UPDATE OF p`,
        [payrollId],
      )
      if (payrollRes.rows.length === 0) {
        const err = new Error(`Payroll record #${payrollId} not found.`)
        ;(err as any).statusCode = 404
        throw err
      }
      const payroll = payrollRes.rows[0]
      const breakdown =
        payroll.breakdown && typeof payroll.breakdown === 'object' ? { ...payroll.breakdown } : {}
      const draftMeta =
        breakdown.draftMeta && typeof breakdown.draftMeta === 'object' ? { ...breakdown.draftMeta } : {}
      const workflow =
        breakdown.workflow && typeof breakdown.workflow === 'object' ? { ...breakdown.workflow } : {}

      const now = new Date().toISOString()
      const actionEnum = decision === 'Approved' ? 'APPROVE' : decision === 'Returned' ? 'RETURN' : 'REJECT'
      const year = new Date().getFullYear()
      const padId = String(payrollId).padStart(4, '0')
      const payRef = `PAY-DB-${payrollId}`
      const fundCode = draftMeta.fundSource || payroll.fund_code || 'F01'
      const grossPay = roundMoney(parseFloat(payroll.gross_pay) || 0)
      const totalDeductions = roundMoney(parseFloat(payroll.total_deductions) || 0)
      const netPay = roundMoney(parseFloat(payroll.net_pay) || Math.max(0, grossPay - totalDeductions))
      const actorAccountId = actorUser.accountId || `USR-${actorUser.id}`

      // Determine which workflow stage is being acted upon
      let resolvedStage = params.stage
      let docType = params.documentType
      if (!resolvedStage) {
        if (docType === 'ORAS' || docType === 'BURAS') {
          resolvedStage = 'COST_CENTER_BUDGET'
        } else if (docType === 'DV') {
          if (actorUser.roles.includes('Office of the Chancellor') && !actorUser.roles.includes('Accountant')) {
            resolvedStage = 'CHANCELLOR'
          } else if (workflow.dv?.stage === 'Awaiting Chancellor Review') {
            resolvedStage = 'CHANCELLOR'
          } else {
            resolvedStage = 'ACCOUNTANT'
          }
        } else if (!docType) {
          // Infer from role & current workflow state for backward-compatible callers
          if (actorUser.roles.includes('Office of the Chancellor') && workflow.dv) {
            docType = 'DV'
            resolvedStage = 'CHANCELLOR'
          } else if (actorUser.roles.includes('Accountant') && workflow.dv) {
            docType = 'DV'
            resolvedStage = 'ACCOUNTANT'
          } else if (
            actorUser.roles.includes('Cost Center Signatory') &&
            workflow.budgetDoc?.stage === 'Awaiting Cost Center Approval'
          ) {
            docType = workflow.budgetDoc.type === 'BURAS' ? 'BURAS' : 'ORAS'
            resolvedStage = 'COST_CENTER_BUDGET'
          } else {
            docType = 'PAYROLL'
            resolvedStage = 'COST_CENTER_PAYROLL'
          }
        } else {
          resolvedStage = 'COST_CENTER_PAYROLL'
        }
      }
      if (!docType) {
        docType =
          resolvedStage === 'COST_CENTER_BUDGET'
            ? (workflow.budgetDoc?.type === 'BURAS' ? 'BURAS' : fundCode === 'F01' ? 'ORAS' : 'BURAS')
            : resolvedStage === 'ACCOUNTANT' || resolvedStage === 'CHANCELLOR'
              ? 'DV'
              : 'PAYROLL'
      }

      // =======================================================================
      // STAGE 6 — Cost Center Signatory — Payroll Approval
      // =======================================================================
      if (resolvedStage === 'COST_CENTER_PAYROLL') {
        const allowed: UserRole[] = ['Cost Center Signatory', 'Immediate Supervisor', 'System Administrator']
        if (!actorUser.roles.some((r) => allowed.includes(r))) {
          const err = new Error(
            `Forbidden: Role ${actorUser.roles.join(', ')} cannot approve Stage 6 Cost Center Payroll Approval.`,
          )
          ;(err as any).statusCode = 403
          throw err
        }

        await checkCostCenterSignatoryAccess(client, Number(payroll.cost_center_id), 'PAYROLL', actorUser)

        const wfId = await ensureWorkflowStep(
          client,
          'PAYROLL',
          1,
          'Cost Center Signatory',
          true,
          'Cost Center Signatory',
        )

        let reqRes = await client.query(
          `SELECT * FROM approval_requests
           WHERE document_type = 'PAYROLL' AND entity_type = 'PAYROLL' AND entity_id = $1
           ORDER BY id DESC LIMIT 1`,
          [payrollId],
        )
        let request = reqRes.rows[0]
        if (!request) {
          const pendSt = await getStatusId(client, 'APPROVAL', 'PENDING')
          const ins = await client.query(
            `INSERT INTO approval_requests (document_type, entity_type, entity_id, current_step, status_id, requested_by)
             VALUES ('PAYROLL', 'PAYROLL', $1, 1, $2, $3)
             RETURNING *`,
            [payrollId, pendSt, actorUser.id],
          )
          request = ins.rows[0]
        }

        const actRes = await client.query(
          `INSERT INTO approval_actions (request_id, workflow_id, acted_by, action, remarks, acted_at)
           VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
           RETURNING *`,
          [request.id, wfId, actorUser.id, actionEnum, remarks?.trim() || null],
        )

        const ccName =
          decisionPayload?.costCenterName ||
          draftMeta.rows?.[0]?.office ||
          payroll.cost_center_name ||
          payroll.office_name ||
          'Assigned Cost Center'
        const ccId = decisionPayload?.costCenterId || 'DEMO-CC-ALPHA'
        const routingInstanceId =
          decisionPayload?.routingInstanceId || `ROUTE-${payRef}-V1`

        const canonicalDecision = {
          id: decisionPayload?.id || `CC-PAY-${payrollId}-${actionEnum}-${Date.now()}`,
          requestId: decisionPayload?.requestId || `CC-REQ-${payRef}`,
          documentReference: payRef,
          documentType: 'Payroll',
          relatedPayroll: payRef,
          payrollPeriod: payroll.period_label,
          fund: fundCode,
          costCenterId: ccId,
          costCenterName: ccName,
          actorAccountId,
          actorName: actorUser.name,
          action: decision === 'Approved' ? 'Approved' : 'Returned',
          recordedAt: now,
          remarks: remarks?.trim() || undefined,
          stageAtDecision: 'Cost Center Payroll Approval',
          currentStage:
            decision === 'Approved'
              ? 'Approved by Cost Center — Ready for Budget ORAS / BURAS'
              : 'Returned to Accounting Section',
          returnDestination: decision === 'Approved' ? undefined : 'Accounting Section',
          routingInstanceId,
        }

        let nextStage: string
        if (decision === 'Approved') {
          nextStage = 'Budget Office — ORAS / BURAS'
          const appReqSt = await getStatusId(client, 'APPROVAL', 'APPROVED')
          const appPaySt = await getStatusId(client, 'PAYROLL', 'APPROVED')
          await client.query(`UPDATE approval_requests SET status_id = $1 WHERE id = $2`, [appReqSt, request.id])

          draftMeta.stage = 'Completed'
          draftMeta.approvalHistory = [
            ...(Array.isArray(draftMeta.approvalHistory) ? draftMeta.approvalHistory : []),
            {
              id: canonicalDecision.id,
              at: now,
              office: ccName,
              actor: actorUser.name,
              action: 'Approved payroll for Budget Office',
              remarks: remarks?.trim() || undefined,
            },
          ]

          workflow.stage = 'READY_FOR_BUDGET'
          workflow.costCenterPayroll = {
            state: 'Approved',
            approvedAt: now,
            approvedBy: actorUser.name,
            actorAccountId,
            costCenterId: ccId,
            costCenterName: ccName,
            remarks: remarks?.trim() || undefined,
            decision: canonicalDecision,
            decisions: [...(workflow.costCenterPayroll?.decisions || []), canonicalDecision],
          }

          breakdown.draftMeta = draftMeta
          breakdown.workflow = workflow

          await client.query(
            `UPDATE payrolls
             SET status_id = $1, breakdown = $2::jsonb, updated_at = CURRENT_TIMESTAMP
             WHERE id = $3`,
            [appPaySt, JSON.stringify(breakdown), payrollId],
          )

          await notifyRoleUsers(
            client,
            'Budget Office',
            'Approved Payroll Ready for ORAS / BURAS',
            `${draftMeta.payrollTypeName || payroll.employment_type} (${payroll.period_label}) was approved by Cost Center Signatory (${actorUser.name}) and is ready for ORAS/BURAS preparation.`,
            'PAYROLL',
            payrollId,
          )
        } else {
          nextStage = 'Returned to Accounting'
          const reqSt = await getStatusId(client, 'APPROVAL', decision === 'Returned' ? 'RETURNED' : 'REJECTED')
          const paySt = await getStatusId(client, 'PAYROLL', decision === 'Returned' ? 'RETURNED' : 'REJECTED')
          await client.query(`UPDATE approval_requests SET status_id = $1 WHERE id = $2`, [reqSt, request.id])

          draftMeta.stage = 'Returned'
          workflow.stage = 'RETURNED_TO_ACCOUNTING'
          workflow.costCenterPayroll = {
            state: 'Returned',
            returnedAt: now,
            returnedBy: actorUser.name,
            actorAccountId,
            costCenterId: ccId,
            costCenterName: ccName,
            remarks: remarks?.trim() || undefined,
            decision: canonicalDecision,
            decisions: [...(workflow.costCenterPayroll?.decisions || []), canonicalDecision],
          }

          breakdown.draftMeta = draftMeta
          breakdown.workflow = workflow

          await client.query(
            `UPDATE payrolls
             SET status_id = $1, breakdown = $2::jsonb, updated_at = CURRENT_TIMESTAMP
             WHERE id = $3`,
            [paySt, JSON.stringify(breakdown), payrollId],
          )

          await notifyRoleUsers(
            client,
            'Accounting',
            'Payroll Returned by Cost Center',
            `${payRef} (${payroll.period_label}) was returned by ${ccName}. Remarks: ${remarks?.trim() || 'See details.'}`,
            'PAYROLL',
            payrollId,
          )
        }

        await auditService.logAction(
          actorUser.id,
          `Stage 6 (${decision}): Cost Center Payroll Approval for ${payRef}`,
          { payrollId, stage: 'Cost Center Payroll Approval', decision, remarks, nextStage },
          ip || null,
          'PAYROLL',
          payrollId,
        )

        await client.query('COMMIT')
        return {
          step: {
            id: Number(actRes.rows[0].id),
            payrollId,
            documentType: 'PAYROLL',
            stage: 'Cost Center Payroll Approval',
            status: decision,
            approverId: actorUser.id,
            approverRole: actorUser.roles[0],
            approverName: actorUser.name,
            costCenter: ccName,
            remarks,
            action: actionEnum,
            sequence: 1,
            updatedAt: now,
          },
          nextStage,
          readyForDv: false,
          workflow,
        }
      }

      // =======================================================================
      // STAGE 8 — Cost Center Signatory — Budget Approval (ORAS / BURAS)
      // =======================================================================
      if (resolvedStage === 'COST_CENTER_BUDGET') {
        const allowed: UserRole[] = ['Cost Center Signatory', 'System Administrator']
        if (!actorUser.roles.some((r) => allowed.includes(r))) {
          const err = new Error(
            `Forbidden: Role ${actorUser.roles.join(', ')} cannot sign Stage 8 Cost Center Budget Approval.`,
          )
          ;(err as any).statusCode = 403
          throw err
        }

        const budgetDocType: 'ORAS' | 'BURAS' =
          docType === 'BURAS' || workflow.budgetDoc?.type === 'BURAS' ? 'BURAS' : 'ORAS'

        await checkCostCenterSignatoryAccess(client, Number(payroll.cost_center_id), budgetDocType, actorUser)

        // Ensure obligation_slip exists
        let slipRes = await client.query(
          `SELECT * FROM obligation_slips WHERE payroll_id = $1 ORDER BY id DESC LIMIT 1`,
          [payrollId],
        )
        let slip = slipRes.rows[0]
        if (!slip) {
          const schedSt = await getStatusId(client, 'DISBURSEMENT', 'SCHEDULED')
          const defaultSlipNo = workflow.budgetDoc?.reference || `${budgetDocType}-${year}-${padId}`
          const insSlip = await client.query(
            `INSERT INTO obligation_slips (payroll_id, slip_no, amount, status_id)
             VALUES ($1, $2, $3, $4)
             ON CONFLICT (slip_no) DO UPDATE SET amount = EXCLUDED.amount
             RETURNING *`,
            [payrollId, defaultSlipNo, workflow.budgetDoc?.amount ?? netPay, schedSt],
          )
          slip = insSlip.rows[0]
        }

        const wfId = await ensureWorkflowStep(
          client,
          budgetDocType,
          1,
          'Cost Center Signatory',
          true,
          `Cost Center ${budgetDocType} Approval`,
        )

        let reqRes = await client.query(
          `SELECT * FROM approval_requests
           WHERE document_type = $1 AND entity_type = 'OBLIGATION_SLIP' AND entity_id = $2
           ORDER BY id DESC LIMIT 1`,
          [budgetDocType, slip.id],
        )
        let request = reqRes.rows[0]
        if (!request) {
          const pendSt = await getStatusId(client, 'APPROVAL', 'PENDING')
          const ins = await client.query(
            `INSERT INTO approval_requests (document_type, entity_type, entity_id, current_step, status_id, requested_by)
             VALUES ($1, 'OBLIGATION_SLIP', $2, 1, $3, $4)
             RETURNING *`,
            [budgetDocType, slip.id, pendSt, actorUser.id],
          )
          request = ins.rows[0]
        }

        const actRes = await client.query(
          `INSERT INTO approval_actions (request_id, workflow_id, acted_by, action, remarks, acted_at)
           VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
           RETURNING *`,
          [request.id, wfId, actorUser.id, actionEnum, remarks?.trim() || null],
        )

        const ccName =
          decisionPayload?.costCenterName ||
          workflow.costCenterPayroll?.costCenterName ||
          payroll.cost_center_name ||
          payroll.office_name ||
          'Assigned Cost Center'
        const ccId = decisionPayload?.costCenterId || workflow.costCenterPayroll?.costCenterId || 'DEMO-CC-ALPHA'
        const budgetRef = workflow.budgetDoc?.reference || slip.slip_no
        const routingInstanceId =
          decisionPayload?.routingInstanceId ||
          workflow.budgetDoc?.routingInstanceId ||
          `BUD-ROUTE-${payrollId}-R1`

        const canonicalDecision = {
          id: decisionPayload?.id || `CC-BUD-${payrollId}-${actionEnum}-${Date.now()}`,
          requestId: decisionPayload?.requestId || `${routingInstanceId}-${ccId}`,
          documentReference: budgetRef,
          documentType: budgetDocType,
          relatedPayroll: payRef,
          payrollPeriod: payroll.period_label,
          fund: fundCode,
          costCenterId: ccId,
          costCenterName: ccName,
          actorAccountId,
          actorName: actorUser.name,
          action: decision === 'Approved' ? 'Approved' : 'Returned',
          recordedAt: now,
          remarks: remarks?.trim() || undefined,
          stageAtDecision: `Cost Center ${budgetDocType} Approval`,
          currentStage:
            decision === 'Approved'
              ? 'Ready for DV — Accounting Section'
              : 'Returned to Budget Office',
          returnDestination: decision === 'Approved' ? undefined : 'Budget Office',
          routingInstanceId,
        }

        const budgetDoc = workflow.budgetDoc
          ? { ...workflow.budgetDoc }
          : {
              id: `BUD-DOC-${payrollId}`,
              reference: budgetRef,
              type: budgetDocType,
              payrollId: payRef,
              payrollReference: payRef,
              sourceSnapshotVersion: 'v1',
              fund: fundCode,
              amount: roundMoney(parseFloat(slip.amount) || netPay),
              particulars: `${budgetDocType} for ${draftMeta.payrollTypeName || payroll.employment_type} (${payroll.period_label})`,
              notes: '',
              supportReferences: [`${payRef}-v1`],
              preparedBy: 'Budget Office',
              createdAt: now,
              updatedAt: now,
              revision: 1,
              stage: 'Awaiting Cost Center Approval',
              currentHolder: ccName,
              requiredCostCenterIds: [ccId],
              routingInstanceId,
              revisions: [],
              events: [],
              demo: true,
            }

        let nextStage: string
        let readyForDv = false

        if (decision === 'Approved') {
          readyForDv = true
          nextStage = 'Accounting — Disbursement Voucher'
          const appReqSt = await getStatusId(client, 'APPROVAL', 'APPROVED')
          const appDisbSt = await getStatusId(client, 'DISBURSEMENT', 'APPROVED')
          const schedDisbSt = await getStatusId(client, 'DISBURSEMENT', 'SCHEDULED')

          await client.query(`UPDATE approval_requests SET status_id = $1 WHERE id = $2`, [appReqSt, request.id])
          await client.query(`UPDATE obligation_slips SET status_id = $1 WHERE id = $2`, [appDisbSt, slip.id])

          // Automatically generate / upsert Disbursement Voucher in PostgreSQL for Stage 9!
          const dvNo = `DV-${year}-${padId}`
          const dvRes = await client.query(
            `INSERT INTO disbursement_vouchers (obligation_slip_id, dv_no, amount, dv_date, status_id)
             VALUES ($1, $2, $3, CURRENT_DATE, $4)
             ON CONFLICT (obligation_slip_id)
             DO UPDATE SET amount = EXCLUDED.amount, status_id = EXCLUDED.status_id
             RETURNING *`,
            [slip.id, dvNo, netPay, schedDisbSt],
          )
          const dvRow = dvRes.rows[0]

          // Persist balanced Journal Entry in PostgreSQL
          const jevNo = `JEV-${year}-${padId}`
          const jeRes = await client.query(
            `INSERT INTO journal_entries (disbursement_voucher_id, jev_no, entry_date, particulars, prepared_by)
             VALUES ($1, $2, CURRENT_DATE, $3, $4)
             ON CONFLICT (disbursement_voucher_id)
             DO UPDATE SET particulars = EXCLUDED.particulars
             RETURNING id`,
            [
              dvRow.id,
              jevNo,
              `Payment of ${draftMeta.payrollTypeName || payroll.employment_type} (${payroll.period_label})`,
              actorUser.id,
            ],
          )
          const jeId = Number(jeRes.rows[0].id)
          await client.query(`DELETE FROM journal_entry_lines WHERE journal_entry_id = $1`, [jeId])
          await client.query(
            `INSERT INTO journal_entry_lines (journal_entry_id, account_code, account_title, debit, credit)
             VALUES ($1, '5-01-01-010', 'Salaries and Wages — Regular', $2, 0)`,
            [jeId, grossPay],
          )
          if (totalDeductions > 0) {
            await client.query(
              `INSERT INTO journal_entry_lines (journal_entry_id, account_code, account_title, debit, credit)
               VALUES ($1, '2-02-01-010', 'Mandatory Deductions & Withholding Tax', 0, $2)`,
              [jeId, totalDeductions],
            )
          }
          await client.query(
            `INSERT INTO journal_entry_lines (journal_entry_id, account_code, account_title, debit, credit)
             VALUES ($1, '2-01-01-020', 'Due to Officers and Employees (Net Pay)', 0, $2)`,
            [jeId, netPay],
          )

          budgetDoc.stage = 'Ready for DV'
          budgetDoc.currentHolder = 'Accounting Section — Ready for DV'
          budgetDoc.updatedAt = now
          budgetDoc.obligationSlipId = Number(slip.id)
          budgetDoc.events = [
            ...(Array.isArray(budgetDoc.events) ? budgetDoc.events : []),
            {
              id: `${budgetDoc.id}-READY-FOR-DV-R${budgetDoc.revision || 1}`,
              action: 'Budget document fully approved',
              actor: actorUser.name,
              office: ccName,
              recordedAt: now,
              remarks:
                remarks?.trim() ||
                'All required Cost Center approvals for ORAS/BURAS are complete. Routed to Accounting for DV preparation.',
              revision: budgetDoc.revision || 1,
            },
          ]

          workflow.stage = 'READY_FOR_DV'
          workflow.budgetDoc = budgetDoc
          workflow.costCenterBudget = {
            state: 'Approved',
            approvedAt: now,
            approvedBy: actorUser.name,
            actorAccountId,
            costCenterId: ccId,
            costCenterName: ccName,
            remarks: remarks?.trim() || undefined,
            decision: canonicalDecision,
            decisions: [...(workflow.costCenterBudget?.decisions || []), canonicalDecision],
          }

          const existingDv = workflow.dv && typeof workflow.dv === 'object' ? workflow.dv : {}
          workflow.dv = {
            ...existingDv,
            id: dvRow.dv_no,
            dbDvId: Number(dvRow.id),
            jevNo,
            payrollId: payRef,
            stage: 'Ready for Accounting Review',
            currentHolder: 'Accounting Office — Ready for DV Review',
            preparedBy: existingDv.preparedBy || 'Accounting Office',
            generatedAt: existingDv.generatedAt || now,
            accountantRouteConfigured: true,
            chancellorRouteConfigured: true,
            activeRoutingInstance: `DV-ROUTE-${dvRow.dv_no}-R${existingDv.currentRevision || 1}`,
            currentRevision: existingDv.currentRevision || 1,
            releaseStatus: 'Not Released',
            events: [
              ...(Array.isArray(existingDv.events) ? existingDv.events : []),
              {
                id: `EVT-${dvRow.dv_no}-READY-${Date.now()}`,
                at: now,
                office: 'Budget Office → Accounting Office',
                user: actorUser.name,
                action: `Ready for DV from approved ${budgetDocType} ${budgetRef}`,
                remarks: 'All required Cost Center approvals for budget utilization are complete.',
              },
            ],
          }

          breakdown.workflow = workflow
          await client.query(
            `UPDATE payrolls SET breakdown = $1::jsonb, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
            [JSON.stringify(breakdown), payrollId],
          )

          await notifyRoleUsers(
            client,
            'Budget Office',
            'Budget Document Approved',
            `${budgetDocType} ${budgetRef} was approved by ${actorUser.name} and routed to Accounting for DV preparation.`,
            'OBLIGATION_SLIP',
            Number(slip.id),
          )
          await notifyRoleUsers(
            client,
            'Accounting',
            'Budget Approved — Ready for DV',
            `${budgetDocType} ${budgetRef} for ${payRef} is approved. Disbursement Voucher ${dvRow.dv_no} is ready for Accounting review.`,
            'DISBURSEMENT_VOUCHER',
            Number(dvRow.id),
          )
        } else {
          nextStage = 'Returned to Budget Office'
          const reqSt = await getStatusId(client, 'APPROVAL', decision === 'Returned' ? 'RETURNED' : 'REJECTED')
          const schedDisbSt = await getStatusId(client, 'DISBURSEMENT', 'SCHEDULED')
          await client.query(`UPDATE approval_requests SET status_id = $1 WHERE id = $2`, [reqSt, request.id])
          await client.query(`UPDATE obligation_slips SET status_id = $1 WHERE id = $2`, [schedDisbSt, slip.id])

          budgetDoc.stage = 'Returned to Budget Office'
          budgetDoc.currentHolder = 'Budget Office'
          budgetDoc.updatedAt = now
          budgetDoc.returnInfo = {
            eventId: canonicalDecision.id,
            costCenterId: ccId,
            costCenterName: ccName,
            actor: actorUser.name,
            recordedAt: now,
            remarks: remarks?.trim() || 'Returned by Cost Center Signatory.',
          }
          budgetDoc.events = [
            ...(Array.isArray(budgetDoc.events) ? budgetDoc.events : []),
            {
              id: canonicalDecision.id,
              action: 'Budget document returned',
              actor: actorUser.name,
              office: ccName,
              recordedAt: now,
              remarks: remarks?.trim() || undefined,
              revision: budgetDoc.revision || 1,
            },
          ]

          workflow.stage = 'BUDGET_RETURNED'
          workflow.budgetDoc = budgetDoc
          workflow.costCenterBudget = {
            state: 'Returned',
            returnedAt: now,
            returnedBy: actorUser.name,
            actorAccountId,
            costCenterId: ccId,
            costCenterName: ccName,
            remarks: remarks?.trim() || undefined,
            decision: canonicalDecision,
            decisions: [...(workflow.costCenterBudget?.decisions || []), canonicalDecision],
          }

          breakdown.workflow = workflow
          await client.query(
            `UPDATE payrolls SET breakdown = $1::jsonb, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
            [JSON.stringify(breakdown), payrollId],
          )

          await notifyRoleUsers(
            client,
            'Budget Office',
            'Budget Document Returned',
            `${budgetDocType} ${budgetRef} was returned by ${ccName}. Remarks: ${remarks?.trim() || 'See details.'}`,
            'OBLIGATION_SLIP',
            Number(slip.id),
          )
        }

        await auditService.logAction(
          actorUser.id,
          `Stage 8 (${decision}): Cost Center ${budgetDocType} Approval (${budgetRef}) for ${payRef}`,
          { payrollId, slipId: Number(slip.id), budgetDocType, decision, remarks, nextStage, readyForDv },
          ip || null,
          'OBLIGATION_SLIP',
          Number(slip.id),
        )

        await client.query('COMMIT')
        return {
          step: {
            id: Number(actRes.rows[0].id),
            payrollId,
            documentType: budgetDocType,
            stage: `Cost Center ${budgetDocType} Approval`,
            status: decision,
            approverId: actorUser.id,
            approverRole: actorUser.roles[0],
            approverName: actorUser.name,
            costCenter: ccName,
            remarks,
            action: actionEnum,
            sequence: 1,
            updatedAt: now,
          },
          nextStage,
          readyForDv,
          workflow,
        }
      }

      // =======================================================================
      // STAGE 10 — Accountant — DV Certification
      // =======================================================================
      if (resolvedStage === 'ACCOUNTANT') {
        const allowed: UserRole[] = ['Accountant', 'System Administrator']
        if (!actorUser.roles.some((r) => allowed.includes(r))) {
          const err = new Error(
            `Forbidden: Role ${actorUser.roles.join(', ')} cannot certify Stage 10 Accountant DV Review.`,
          )
          ;(err as any).statusCode = 403
          throw err
        }

        const dvRes = await client.query(
          `SELECT dv.*
           FROM disbursement_vouchers dv
           JOIN obligation_slips os ON os.id = dv.obligation_slip_id
           WHERE os.payroll_id = $1
           ORDER BY dv.id DESC LIMIT 1`,
          [payrollId],
        )
        if (dvRes.rows.length === 0) {
          const err = new Error(`Disbursement Voucher not found for payroll #${payrollId}. Complete Stages 7–9 first.`)
          ;(err as any).statusCode = 400
          throw err
        }
        const dvRow = dvRes.rows[0]

        const wfId = await ensureWorkflowStep(
          client,
          'DV',
          1,
          'Accountant',
          false,
          'Accountant DV Certification',
        )
        await ensureWorkflowStep(
          client,
          'DV',
          2,
          'Office of the Chancellor',
          false,
          'Chancellor Final Approval',
        )

        let reqRes = await client.query(
          `SELECT * FROM approval_requests
           WHERE document_type = 'DV' AND entity_type = 'DISBURSEMENT_VOUCHER' AND entity_id = $1
           ORDER BY id DESC LIMIT 1`,
          [dvRow.id],
        )
        let request = reqRes.rows[0]
        if (!request) {
          const pendSt = await getStatusId(client, 'APPROVAL', 'PENDING')
          const ins = await client.query(
            `INSERT INTO approval_requests (document_type, entity_type, entity_id, current_step, status_id, requested_by)
             VALUES ('DV', 'DISBURSEMENT_VOUCHER', $1, 1, $2, $3)
             RETURNING *`,
            [dvRow.id, pendSt, actorUser.id],
          )
          request = ins.rows[0]
        }

        const actRes = await client.query(
          `INSERT INTO approval_actions (request_id, workflow_id, acted_by, action, remarks, acted_at)
           VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
           RETURNING *`,
          [request.id, wfId, actorUser.id, actionEnum, remarks?.trim() || null],
        )

        const dvState = workflow.dv && typeof workflow.dv === 'object' ? { ...workflow.dv } : { id: dvRow.dv_no }
        const routingInstanceId =
          decisionPayload?.routingInstanceId ||
          dvState.activeRoutingInstance ||
          `DV-ROUTE-${dvRow.dv_no}-R${dvState.currentRevision || 1}`

        const accountantDecision = {
          id: decisionPayload?.id || `${dvRow.dv_no}-ACCOUNTANT-${actionEnum}-${Date.now()}`,
          dvId: dvRow.dv_no,
          payrollId: payRef,
          routingInstanceId,
          action: decision === 'Approved' ? 'Approved' : 'Returned',
          responsibleRole: 'Accountant',
          recordedUser: actorUser.name,
          recordedAt: now,
          remarks: remarks?.trim() || undefined,
          priorWorkflowStage: dvState.stage || 'Awaiting Accountant Review',
          nextWorkflowStage:
            decision === 'Approved' ? 'Awaiting Chancellor Review' : 'Returned to Accounting',
          nextHoldingOffice:
            decision === 'Approved' ? 'Office of the Chancellor' : 'Accounting Section',
        }

        let nextStage: string
        if (decision === 'Approved') {
          nextStage = 'Office of the Chancellor — Final Approval'
          const pendSt = await getStatusId(client, 'APPROVAL', 'PENDING')
          const certSt = await getStatusId(client, 'DISBURSEMENT', 'CERTIFIED')
          await client.query(
            `UPDATE approval_requests SET current_step = 2, status_id = $1 WHERE id = $2`,
            [pendSt, request.id],
          )
          await client.query(`UPDATE disbursement_vouchers SET status_id = $1 WHERE id = $2`, [certSt, dvRow.id])

          dvState.id = dvRow.dv_no
          dvState.dbDvId = Number(dvRow.id)
          dvState.stage = 'Awaiting Chancellor Review'
          dvState.currentHolder = 'Office of the Chancellor'
          dvState.activeRoutingInstance = routingInstanceId
          dvState.receivedByChancellorAt = now
          dvState.chancellorRouteConfigured = true
          dvState.accountantDecisions = [...(dvState.accountantDecisions || []), accountantDecision]
          dvState.events = [
            ...(dvState.events || []),
            {
              id: accountantDecision.id,
              at: now,
              office: 'Accountant',
              user: actorUser.name,
              action: 'Accountant approved DV',
              remarks: remarks?.trim() || 'Accountant certified DV and forwarded to Office of the Chancellor.',
            },
          ]
          workflow.stage = 'AWAITING_CHANCELLOR_REVIEW'
          workflow.dv = dvState

          await notifyRoleUsers(
            client,
            'Office of the Chancellor',
            'DV Awaiting Chancellor Approval',
            `Disbursement Voucher ${dvRow.dv_no} (${payroll.period_label}) was certified by Accountant (${actorUser.name}) and is ready for Chancellor approval.`,
            'DISBURSEMENT_VOUCHER',
            Number(dvRow.id),
          )
        } else {
          nextStage = 'Returned to Accounting'
          const retSt = await getStatusId(client, 'APPROVAL', decision === 'Returned' ? 'RETURNED' : 'REJECTED')
          const schedSt = await getStatusId(client, 'DISBURSEMENT', 'SCHEDULED')
          await client.query(`UPDATE approval_requests SET status_id = $1 WHERE id = $2`, [retSt, request.id])
          await client.query(`UPDATE disbursement_vouchers SET status_id = $1 WHERE id = $2`, [schedSt, dvRow.id])

          dvState.id = dvRow.dv_no
          dvState.dbDvId = Number(dvRow.id)
          dvState.stage = 'Returned to Accounting'
          dvState.currentHolder = 'Accounting Section'
          dvState.accountantDecisions = [...(dvState.accountantDecisions || []), accountantDecision]
          dvState.returnInfo = {
            office: 'Accountant',
            at: now,
            remarks: remarks?.trim() || 'Returned by Accountant.',
            stage: 'Accountant DV Review',
            issueSource: decisionPayload?.issueSource || 'Accounting DV review',
            recheckAuthorized: true,
          }
          dvState.events = [
            ...(dvState.events || []),
            {
              id: accountantDecision.id,
              at: now,
              office: 'Accountant',
              user: actorUser.name,
              action: 'Accountant returned DV to Accounting',
              remarks: remarks?.trim() || undefined,
            },
          ]
          workflow.stage = 'DV_RETURNED_TO_ACCOUNTING'
          workflow.dv = dvState

          await notifyRoleUsers(
            client,
            'Accounting',
            'DV Returned by Accountant',
            `Disbursement Voucher ${dvRow.dv_no} was returned by Accountant. Remarks: ${remarks?.trim() || 'See details.'}`,
            'DISBURSEMENT_VOUCHER',
            Number(dvRow.id),
          )
        }

        breakdown.workflow = workflow
        await client.query(
          `UPDATE payrolls SET breakdown = $1::jsonb, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
          [JSON.stringify(breakdown), payrollId],
        )

        await auditService.logAction(
          actorUser.id,
          `Stage 10 (${decision}): Accountant DV Certification (${dvRow.dv_no}) for ${payRef}`,
          { payrollId, dvId: Number(dvRow.id), dvNo: dvRow.dv_no, decision, remarks, nextStage },
          ip || null,
          'DISBURSEMENT_VOUCHER',
          Number(dvRow.id),
        )

        await client.query('COMMIT')
        return {
          step: {
            id: Number(actRes.rows[0].id),
            payrollId,
            documentType: 'DV',
            stage: 'Accountant DV Certification',
            status: decision,
            approverId: actorUser.id,
            approverRole: actorUser.roles[0],
            approverName: actorUser.name,
            remarks,
            action: actionEnum,
            sequence: 1,
            updatedAt: now,
          },
          nextStage,
          readyForDv: true,
          workflow,
        }
      }

      // =======================================================================
      // STAGE 11 — Office of the Chancellor — Final Approval
      // =======================================================================
      const allowedChancellor: UserRole[] = ['Office of the Chancellor', 'System Administrator']
      if (!actorUser.roles.some((r) => allowedChancellor.includes(r))) {
        const err = new Error(
          `Forbidden: Role ${actorUser.roles.join(', ')} cannot execute Stage 11 Chancellor Final Approval.`,
        )
        ;(err as any).statusCode = 403
        throw err
      }

      const dvRes = await client.query(
        `SELECT dv.*
         FROM disbursement_vouchers dv
         JOIN obligation_slips os ON os.id = dv.obligation_slip_id
         WHERE os.payroll_id = $1
         ORDER BY dv.id DESC LIMIT 1`,
        [payrollId],
      )
      if (dvRes.rows.length === 0) {
        const err = new Error(`Disbursement Voucher not found for payroll #${payrollId}. Complete Stages 7–10 first.`)
        ;(err as any).statusCode = 400
        throw err
      }
      const dvRow = dvRes.rows[0]

      const wfId = await ensureWorkflowStep(
        client,
        'DV',
        2,
        'Office of the Chancellor',
        false,
        'Chancellor Final Approval',
      )

      let reqRes = await client.query(
        `SELECT * FROM approval_requests
         WHERE document_type = 'DV' AND entity_type = 'DISBURSEMENT_VOUCHER' AND entity_id = $1
         ORDER BY id DESC LIMIT 1`,
        [dvRow.id],
      )
      let request = reqRes.rows[0]
      if (!request) {
        const pendSt = await getStatusId(client, 'APPROVAL', 'PENDING')
        const ins = await client.query(
          `INSERT INTO approval_requests (document_type, entity_type, entity_id, current_step, status_id, requested_by)
           VALUES ('DV', 'DISBURSEMENT_VOUCHER', $1, 2, $2, $3)
           RETURNING *`,
          [dvRow.id, pendSt, actorUser.id],
        )
        request = ins.rows[0]
      }

      const actRes = await client.query(
        `INSERT INTO approval_actions (request_id, workflow_id, acted_by, action, remarks, acted_at)
         VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
         RETURNING *`,
        [request.id, wfId, actorUser.id, actionEnum, remarks?.trim() || null],
      )

      const dvState = workflow.dv && typeof workflow.dv === 'object' ? { ...workflow.dv } : { id: dvRow.dv_no }
      const routingInstanceId =
        decisionPayload?.routingInstanceId ||
        dvState.activeRoutingInstance ||
        `DV-ROUTE-${dvRow.dv_no}-R${dvState.currentRevision || 1}`
      const dvRevision = dvState.currentRevision || 1

      const chancellorDecision = {
        id: decisionPayload?.id || `${dvRow.dv_no}-CHANCELLOR-${actionEnum}-${Date.now()}`,
        dvId: dvRow.dv_no,
        payrollId: payRef,
        dvRevision,
        routingInstanceId,
        action: decision === 'Approved' ? 'Approved' : 'Returned',
        actorUserId: actorAccountId,
        recordedUser: actorUser.name,
        recordedAt: now,
        remarks: remarks?.trim() || undefined,
        previousStage: dvState.stage || 'Awaiting Chancellor Review',
        nextStage: decision === 'Approved' ? 'DV Approved' : 'Returned to Accounting',
        nextHoldingOffice: decision === 'Approved' ? 'Cashier Office' : 'Accounting Section',
      }

      let nextStage: string
      if (decision === 'Approved') {
        nextStage = 'Cashier — Payroll Release'
        const appReqSt = await getStatusId(client, 'APPROVAL', 'APPROVED')
        const appDisbSt = await getStatusId(client, 'DISBURSEMENT', 'APPROVED')
        const appPaySt = await getStatusId(client, 'PAYROLL', 'APPROVED')

        await client.query(`UPDATE approval_requests SET status_id = $1 WHERE id = $2`, [appReqSt, request.id])
        await client.query(`UPDATE disbursement_vouchers SET status_id = $1 WHERE id = $2`, [appDisbSt, dvRow.id])

        const regNo = payroll.register_no || `REG-${year}-${padId}`
        const adaNo = `ADA-${year}-${padId}`
        const lbFile = `LB_PAYROLL_${year}_${padId}.txt`
        const empCount = Array.isArray(draftMeta.rows) && draftMeta.rows.length > 0 ? draftMeta.rows.length : 1

        // Persist ADA form & Bank upload metadata in PostgreSQL so Cashier sees the release bundle!
        const adaRes = await client.query(
          `INSERT INTO ada_forms (payroll_id, form_type, ada_no, total_amount, file_path, status_id)
           VALUES ($1, 'ADA', $2, $3, $4, $5)
           ON CONFLICT (ada_no) DO UPDATE SET total_amount = EXCLUDED.total_amount, status_id = EXCLUDED.status_id
           RETURNING id`,
          [payrollId, adaNo, netPay, `/uploads/${adaNo}.pdf`, appDisbSt],
        )
        const adaId = Number(adaRes.rows[0].id)
        await client.query(
          `INSERT INTO bank_upload_files (ada_id, file_name, record_count, total_amount)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (ada_id) DO UPDATE SET file_name = EXCLUDED.file_name, record_count = EXCLUDED.record_count, total_amount = EXCLUDED.total_amount`,
          [adaId, lbFile, empCount, netPay],
        )

        const downstreamBundle = decisionPayload?.bundle || {
          id: `${dvRow.dv_no}-DOWNSTREAM-R${dvRevision}`,
          dvId: dvRow.dv_no,
          payrollId: payRef,
          payrollRegisterReference: regNo,
          adaAdcaReference: adaNo,
          bankUploadMetadataReference: lbFile,
          sourcePayrollTotal: netPay,
          dvTotal: netPay,
          generatedDocumentTotal: netPay,
          reconciliationState: 'Reconciled',
          missingBankAccountEmployeeIds: [],
          state: 'Ready for Cashier',
          createdAt: now,
          demoOnly: true,
        }

        dvState.id = dvRow.dv_no
        dvState.dbDvId = Number(dvRow.id)
        dvState.stage = 'DV Approved'
        dvState.currentHolder = 'Cashier Office'
        dvState.releaseStatus = 'Not Released'
        dvState.chancellorDecisions = [...(dvState.chancellorDecisions || []), chancellorDecision]
        dvState.downstreamBundle = downstreamBundle
        dvState.events = [
          ...(dvState.events || []),
          {
            id: `${chancellorDecision.id}-EVENT`,
            at: now,
            office: 'Office of the Chancellor',
            user: actorUser.name,
            action: 'Approved DV',
            remarks: remarks?.trim() || undefined,
          },
          {
            id: `${downstreamBundle.id}-EVENT`,
            at: now,
            office: 'Payroll Disbursement System',
            action: 'Prepared reconciled release document bundle for Cashier',
            remarks: `Register ${regNo}, ADA ${adaNo}, Bank file ${lbFile} persisted in PostgreSQL.`,
          },
        ]

        workflow.stage = 'READY_FOR_CASHIER_RELEASE'
        workflow.dv = dvState
        breakdown.workflow = workflow

        await client.query(
          `UPDATE payrolls
           SET status_id = $1,
               register_no = COALESCE(register_no, $2),
               register_generated_at = COALESCE(register_generated_at, CURRENT_TIMESTAMP),
               register_generated_by = COALESCE(register_generated_by, $3),
               breakdown = $4::jsonb,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $5`,
          [appPaySt, regNo, actorUser.id, JSON.stringify(breakdown), payrollId],
        )

        await notifyRoleUsers(
          client,
          'Cashier',
          'Payroll Documents Ready',
          `Chancellor-approved payroll ${payRef} (DV ${dvRow.dv_no}, ${payroll.period_label}) is ready for Cashier review and release.`,
          'DISBURSEMENT_VOUCHER',
          Number(dvRow.id),
        )
      } else {
        nextStage = 'Returned to Accounting'
        const retSt = await getStatusId(client, 'APPROVAL', decision === 'Returned' ? 'RETURNED' : 'REJECTED')
        const schedSt = await getStatusId(client, 'DISBURSEMENT', 'SCHEDULED')
        await client.query(`UPDATE approval_requests SET status_id = $1 WHERE id = $2`, [retSt, request.id])
        await client.query(`UPDATE disbursement_vouchers SET status_id = $1 WHERE id = $2`, [schedSt, dvRow.id])

        dvState.id = dvRow.dv_no
        dvState.dbDvId = Number(dvRow.id)
        dvState.stage = 'Returned to Accounting'
        dvState.currentHolder = 'Accounting Section'
        dvState.chancellorDecisions = [...(dvState.chancellorDecisions || []), chancellorDecision]
        dvState.returnInfo = {
          office: 'Office of the Chancellor',
          at: now,
          remarks: remarks?.trim() || 'Returned by Office of the Chancellor.',
          stage: 'Chancellor DV Review',
          issueSource: 'Chancellor DV review',
          recheckAuthorized: true,
        }
        dvState.events = [
          ...(dvState.events || []),
          {
            id: `${chancellorDecision.id}-EVENT`,
            at: now,
            office: 'Office of the Chancellor',
            user: actorUser.name,
            action: 'Returned DV to Accounting Section',
            remarks: remarks?.trim() || undefined,
          },
        ]

        workflow.stage = 'DV_RETURNED_TO_ACCOUNTING'
        workflow.dv = dvState
        breakdown.workflow = workflow

        await client.query(
          `UPDATE payrolls SET breakdown = $1::jsonb, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
          [JSON.stringify(breakdown), payrollId],
        )

        await notifyRoleUsers(
          client,
          'Accounting',
          'DV Returned by Chancellor',
          `Disbursement Voucher ${dvRow.dv_no} was returned by Office of the Chancellor. Remarks: ${remarks?.trim() || 'See details.'}`,
          'DISBURSEMENT_VOUCHER',
          Number(dvRow.id),
        )
      }

      await auditService.logAction(
        actorUser.id,
        `Stage 11 (${decision}): Chancellor Final DV Approval (${dvRow.dv_no}) for ${payRef}`,
        { payrollId, dvId: Number(dvRow.id), dvNo: dvRow.dv_no, decision, remarks, nextStage },
        ip || null,
        'DISBURSEMENT_VOUCHER',
        Number(dvRow.id),
      )

      await client.query('COMMIT')
      return {
        step: {
          id: Number(actRes.rows[0].id),
          payrollId,
          documentType: 'DV',
          stage: 'Chancellor Final Approval',
          status: decision,
          approverId: actorUser.id,
          approverRole: actorUser.roles[0],
          approverName: actorUser.name,
          remarks,
          action: actionEnum,
          sequence: 2,
          updatedAt: now,
        },
        nextStage,
        readyForDv: true,
        workflow,
      }
    } catch (err) {
      await client.query('ROLLBACK')
      throw err
    } finally {
      client.release()
    }
  },
}
