import type { Response } from 'express'
import type { AuthenticatedRequest } from '../../middleware/auth'
import { disbursementService } from './disbursement.service'

function getParam(val: string | string[] | undefined): string {
  if (Array.isArray(val)) return val[0] || ''
  return val || ''
}

export const disbursementController = {
  async getAll(_req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const records = await disbursementService.findAll()
      res.status(200).json(records)
    } catch (err) {
      console.error('[disbursementController] getAll error:', err)
      res.status(500).json({ message: 'Failed to retrieve disbursement records.' })
    }
  },

  async getByPayroll(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const rawParam = getParam(req.params.payrollId)
      let payrollId = parseInt(rawParam, 10)
      if (isNaN(payrollId) && rawParam) {
        const match = rawParam.match(/\d+/)
        if (match) {
          payrollId = parseInt(match[0], 10)
        }
      }
      if (isNaN(payrollId)) {
        res.status(400).json({ message: 'Invalid payroll ID.' })
        return
      }

      const record = await disbursementService.findByPayroll(payrollId)
      if (!record) {
        res.status(404).json({ message: 'Disbursement record not found for payroll.' })
        return
      }

      res.status(200).json(record)
    } catch (err) {
      console.error('[disbursementController] getByPayroll error:', err)
      res.status(500).json({ message: 'Failed to retrieve disbursement record.' })
    }
  },

  async getDv(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const rawParam = getParam(req.params.payrollId)
      let payrollId = parseInt(rawParam, 10)
      if (isNaN(payrollId) && rawParam) {
        const match = rawParam.match(/\d+/)
        if (match) {
          payrollId = parseInt(match[0], 10)
        }
      }
      if (isNaN(payrollId)) {
        res.status(400).json({ message: 'Invalid payroll ID.' })
        return
      }

      const dv = await disbursementService.generateDisbursementVoucher(payrollId)
      res.status(200).json(dv)
    } catch (err: any) {
      console.error('[disbursementController] getDv error:', err)
      res.status(500).json({ message: err.message || 'Failed to generate Disbursement Voucher.' })
    }
  },

  async updateDv(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ message: 'Authentication required.' })
        return
      }
      const rawParam = getParam(req.params.payrollId)
      let payrollId = parseInt(rawParam, 10)
      if (isNaN(payrollId) && rawParam) {
        const match = rawParam.match(/\d+/)
        if (match) payrollId = parseInt(match[0], 10)
      }
      if (isNaN(payrollId)) {
        res.status(400).json({ message: 'Invalid payroll ID.' })
        return
      }

      const ip = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || null
      const result = await disbursementService.updateDvWorkflow(payrollId, req.body || {}, req.user, ip)
      res.status(200).json({
        message: 'Disbursement Voucher workflow state saved.',
        ...result,
      })
    } catch (err: any) {
      console.error('[disbursementController] updateDv error:', err)
      const status = err.statusCode || 500
      res.status(status).json({ message: err.message || 'Failed to update Disbursement Voucher.' })
    }
  },

  async getBudgetDoc(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const rawParam = getParam(req.params.payrollId)
      let payrollId = parseInt(rawParam, 10)
      if (isNaN(payrollId) && rawParam) {
        const match = rawParam.match(/\d+/)
        if (match) {
          payrollId = parseInt(match[0], 10)
        }
      }
      if (isNaN(payrollId)) {
        res.status(400).json({ message: 'Invalid payroll ID.' })
        return
      }

      const doc = await disbursementService.generateBudgetDocument(payrollId)
      res.status(200).json(doc)
    } catch (err: any) {
      console.error('[disbursementController] getBudgetDoc error:', err)
      res.status(500).json({ message: err.message || 'Failed to generate ORAS/BURAS document.' })
    }
  },

  async saveBudgetDoc(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ message: 'Authentication required.' })
        return
      }
      const rawParam = getParam(req.params.payrollId)
      let payrollId = parseInt(rawParam, 10)
      if (isNaN(payrollId) && rawParam) {
        const match = rawParam.match(/\d+/)
        if (match) payrollId = parseInt(match[0], 10)
      }
      if (isNaN(payrollId)) {
        res.status(400).json({ message: 'Invalid payroll ID.' })
        return
      }

      const ip = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || null
      const result = await disbursementService.saveBudgetDocument(payrollId, req.body || {}, req.user, ip)
      res.status(200).json({
        message: 'ORAS / BURAS budget document saved successfully.',
        ...result,
      })
    } catch (err: any) {
      console.error('[disbursementController] saveBudgetDoc error:', err)
      const status = err.statusCode || 500
      res.status(status).json({ message: err.message || 'Failed to save ORAS/BURAS document.' })
    }
  },

  async getLandBank(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const rawParam = getParam(req.params.payrollId)
      let payrollId = parseInt(rawParam, 10)
      if (isNaN(payrollId) && rawParam) {
        const match = rawParam.match(/\d+/)
        if (match) {
          payrollId = parseInt(match[0], 10)
        }
      }
      if (isNaN(payrollId)) {
        res.status(400).json({ message: 'Invalid payroll ID.' })
        return
      }

      const ip = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || null
      const lb = await disbursementService.generateLandBankFile(payrollId, req.user?.id, ip)
      res.status(200).json(lb)
    } catch (err: any) {
      console.error('[disbursementController] getLandBank error:', err)
      res.status(500).json({ message: err.message || 'Failed to generate LandBank export file.' })
    }
  },

  async release(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const rawParam = getParam(req.params.payrollId)
      let payrollId = parseInt(rawParam, 10)
      if (isNaN(payrollId) && rawParam) {
        const match = rawParam.match(/\d+/)
        if (match) {
          payrollId = parseInt(match[0], 10)
        }
      }
      if (isNaN(payrollId)) {
        res.status(400).json({ message: 'Invalid payroll ID.' })
        return
      }

      const ip = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || null
      const released = await disbursementService.releaseDisbursement(
        payrollId,
        req.user?.id,
        ip,
        req.body || {},
        req.user,
      )

      res.status(200).json({
        message: 'Disbursement released and employee payslips published successfully.',
        disbursement: released,
      })
    } catch (err: any) {
      console.error('[disbursementController] release error:', err)
      res.status(500).json({ message: err.message || 'Failed to release disbursement.' })
    }
  },
}
