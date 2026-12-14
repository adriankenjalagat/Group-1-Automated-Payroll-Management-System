import type { Response } from 'express'
import type { AuthenticatedRequest } from '../../middleware/auth'
import { payrollRequirementsService } from './payrollRequirements.service'

function getParam(val: string | string[] | undefined): string {
  return Array.isArray(val) ? val[0] : val || ''
}

export const payrollRequirementsController = {
  async getAll(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const payrollTypeId = typeof req.query.payrollTypeId === 'string' ? req.query.payrollTypeId : undefined
      const records = await payrollRequirementsService.findAll(payrollTypeId)
      res.status(200).json(records)
    } catch (error) {
      console.error('[payrollRequirementsController] getAll error:', error)
      res.status(500).json({ message: 'Failed to load document requirements.' })
    }
  },

  async create(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const ip = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || null
      const created = await payrollRequirementsService.create(req.body, req.user?.id, ip)
      res.status(201).json({
        message: 'Document requirement saved to database.',
        requirement: created,
      })
    } catch (error: any) {
      console.error('[payrollRequirementsController] create error:', error)
      const status = error.statusCode || 400
      res.status(status).json({ message: error.message || 'Failed to save document requirement.' })
    }
  },

  async update(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const id = getParam(req.params.id)
      const ip = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || null
      const updated = await payrollRequirementsService.update(id, req.body, req.user?.id, ip)
      if (!updated) {
        res.status(404).json({ message: 'Document requirement not found.' })
        return
      }
      res.status(200).json({
        message: 'Document requirement updated in database.',
        requirement: updated,
      })
    } catch (error: any) {
      console.error('[payrollRequirementsController] update error:', error)
      const status = error.statusCode || 400
      res.status(status).json({ message: error.message || 'Failed to update document requirement.' })
    }
  },

  async deactivate(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const id = getParam(req.params.id)
      const ip = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || null
      const updated = await payrollRequirementsService.deactivate(id, req.user?.id, ip)
      if (!updated) {
        res.status(404).json({ message: 'Document requirement not found.' })
        return
      }
      res.status(200).json({
        message: 'Document requirement deactivated.',
        requirement: updated,
      })
    } catch (error: any) {
      console.error('[payrollRequirementsController] deactivate error:', error)
      const status = error.statusCode || 400
      res.status(status).json({ message: error.message || 'Failed to deactivate document requirement.' })
    }
  },
}
