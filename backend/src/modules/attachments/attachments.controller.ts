import type { Response } from 'express'
import type { AuthenticatedRequest } from '../../middleware/auth'
import { attachmentsService } from './attachments.service'
import { pool } from '../../config/db'
import path from 'path'
import fs from 'fs'
import { storageConfig } from '../../config/storage'

function getParam(val: string | string[] | undefined): string {
  if (Array.isArray(val)) return val[0] || ''
  return val || ''
}

function isEmployeeOnly(req: AuthenticatedRequest): boolean {
  return Boolean(req.user && req.user.roles.length > 0 && req.user.roles.every((r) => r === 'Employee'))
}

async function userOwnsSubmission(
  submissionId: string,
  user: NonNullable<AuthenticatedRequest['user']>,
): Promise<boolean> {
  const numericId = parseInt(submissionId.trim().replace(/^SUB-/i, ''), 10)
  if (isNaN(numericId)) return false
  const res = await pool.query(
    `SELECT 1
     FROM documents d
     LEFT JOIN employees e ON e.id = d.employee_id
     WHERE d.id = $1
       AND d.record_kind = 'SUBMISSION'
       AND (
         d.submitted_by = $2
         OR ($3::bigint IS NOT NULL AND d.employee_id = $3)
         OR ($4::text IS NOT NULL AND e.employee_no = $4)
       )
     LIMIT 1`,
    [numericId, user.id, user.employeeId ?? null, user.accountId ?? null],
  )
  return res.rows.length > 0
}

export const attachmentsController = {
  async getAll(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const requestedEmployeeId = req.query.employeeId as string | undefined

      // If user is Employee only, restrict query to own submissions (by linked employee or submitted_by user id)
      const records = isEmployeeOnly(req)
        ? await attachmentsService.findAll({
            employeeId: req.user!.employeeId ? String(req.user!.employeeId) : undefined,
            submittedByUserId: req.user!.id,
          })
        : await attachmentsService.findAll(requestedEmployeeId)

      res.status(200).json(records)
    } catch (err) {
      console.error('[attachmentsController] getAll error:', err)
      res.status(500).json({ message: 'Failed to retrieve submissions.' })
    }
  },

  async getById(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const id = getParam(req.params.id)
      const record = await attachmentsService.findById(id)
      if (!record) {
        res.status(404).json({ message: 'Submission not found.' })
        return
      }

      if (isEmployeeOnly(req) && !(await userOwnsSubmission(id, req.user!))) {
        res.status(403).json({ message: 'Access denied: You may only view your own submission.' })
        return
      }

      res.status(200).json(record)
    } catch (err) {
      console.error('[attachmentsController] getById error:', err)
      res.status(500).json({ message: 'Failed to retrieve submission.' })
    }
  },

  async create(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const ip = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || null

      // Prefer explicit HR employeeId, otherwise fall back to user's linked employeeId or account identifier
      const empId =
        req.body.employeeId ||
        (req.user?.employeeId ? String(req.user.employeeId) : undefined) ||
        (req.user?.roles.includes('Employee') ? req.user.accountId || String(req.user.id) : undefined)

      if (!empId) {
        res.status(400).json({ message: 'Employee ID is required.' })
        return
      }

      const payload = isEmployeeOnly(req)
        ? {
            ...req.body,
            employeeId: empId,
            status: 'Submitted' as const,
            supervisorValidation: undefined,
            hrVerification: undefined,
          }
        : { ...req.body, employeeId: empId }

      const created = await attachmentsService.create(payload, req.user?.id, ip)

      res.status(201).json(created)
    } catch (err: any) {
      console.error('[attachmentsController] create error:', err)
      res.status(400).json({ message: err.message || 'Failed to create submission.' })
    }
  },

  async update(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const id = getParam(req.params.id)
      const ip = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || null

      if (isEmployeeOnly(req)) {
        const owns = await userOwnsSubmission(id, req.user!)
        if (!owns) {
          res.status(403).json({ message: 'Access denied: You may only resubmit your own submission.' })
          return
        }
        const existing = await attachmentsService.findById(id)
        if (!existing) {
          res.status(404).json({ message: 'Submission not found.' })
          return
        }
        if (existing.status !== 'Returned') {
          res.status(400).json({ message: 'Only returned submissions may be corrected and resubmitted.' })
          return
        }
        const resubmitted = await attachmentsService.update(
          id,
          {
            status: 'Submitted',
            attachments: req.body.attachments,
            versions: req.body.versions,
            resubmittedOn: req.body.resubmittedOn,
            remark: req.body.remark,
          },
          req.user?.id,
          ip,
        )
        res.status(200).json(resubmitted)
        return
      }

      const updated = await attachmentsService.update(id, req.body, req.user?.id, ip)
      if (!updated) {
        res.status(404).json({ message: 'Submission not found.' })
        return
      }
      res.status(200).json(updated)
    } catch (err: any) {
      console.error('[attachmentsController] update error:', err)
      res.status(500).json({ message: err.message || 'Failed to update submission.' })
    }
  },

  /**
   * POST /api/attachments/upload — Upload a physical file.
   * Validates file type, size, generates safe filename, stores metadata in PostgreSQL.
   */
  async uploadFile(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ message: 'Authentication required.' })
        return
      }

      const file = req.file
      if (!file) {
        res.status(400).json({ message: 'No file was uploaded. Send a file in the "file" field.' })
        return
      }

      const ip = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || null
      const { employeeId, documentType, payrollType, period, uploadOnly } = req.body as {
        employeeId?: string
        documentType?: string
        payrollType?: string
        period?: string
        uploadOnly?: string | boolean
      }

      const isStageOnly =
        uploadOnly === true ||
        uploadOnly === 'true' ||
        req.query.saveOnly === 'true'

      if (isStageOnly) {
        res.status(201).json({
          message: 'File uploaded successfully.',
          id: 0,
          filename: file.filename,
          originalName: file.originalname,
          mimeType: file.mimetype,
          sizeBytes: file.size,
        })
        return
      }

      // Resolve employee
      const empId = employeeId || (req.user.roles.includes('Employee') ? String(req.user.employeeId || req.user.id) : undefined)

      let empDbId: number | null = null
      if (empId) {
        const empRes = await pool.query(
          `SELECT id FROM employees WHERE employee_no = $1 OR (id::text = $1 AND $1 ~ '^[0-9]+$') LIMIT 1`,
          [String(empId)],
        )
        if (empRes.rows.length > 0) {
          empDbId = Number(empRes.rows[0].id)
        }
      }
      if (!empDbId && !req.user.roles.includes('Employee')) {
        const firstEmp = await pool.query(`SELECT id FROM employees ORDER BY id ASC LIMIT 1`)
        empDbId = firstEmp.rows[0] ? Number(firstEmp.rows[0].id) : null
      }

      const created = await attachmentsService.create(
        {
          employeeId: empDbId ? String(empDbId) : '',
          payrollType: payrollType || 'Regular Monthly Payroll',
          period: period || 'November 2026',
          attachments: [
            {
              requirementId: 'doc-upload',
              filename: file.filename,
              originalName: file.originalname,
              documentType: documentType || 'Supporting Document',
              available: true,
              previewAvailable: true,
            },
          ],
        },
        req.user.id,
        ip,
      )

      const numericId = parseInt(created.id.replace(/^SUB-/i, ''), 10)
      res.status(201).json({
        message: 'File uploaded successfully.',
        id: numericId,
        submissionCode: created.id,
        filename: file.filename,
        originalName: file.originalname,
        mimeType: file.mimetype,
        sizeBytes: file.size,
      })
    } catch (err: any) {
      console.error('[attachmentsController] uploadFile error:', err)
      // Multer errors (file too large, wrong type)
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({ message: `File exceeds maximum size of ${storageConfig.maxFileSizeBytes / (1024 * 1024)}MB.` })
        return
      }
      res.status(400).json({ message: err.message || 'Failed to upload file.' })
    }
  },

  /**
   * GET /api/attachments/:id/download — Download a physical file.
   * Enforces ownership checks: employee can only download own files,
   * HR/Supervisor/Admin can download any.
   */
  async downloadFile(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ message: 'Authentication required.' })
        return
      }

      const id = getParam(req.params.id)
      const numericId = parseInt(id.trim().replace(/^SUB-/i, ''), 10)
      if (isNaN(numericId)) {
        res.status(404).json({ message: 'Attachment not found.' })
        return
      }

      // Look up the document and file path in the unified `documents` table (strip fileBlobs for metadata lookup)
      const attRes = await pool.query(
        `SELECT d.id, d.file_path, (d.history - 'fileBlobs') AS history
         FROM documents d
         WHERE d.id = $1 AND d.record_kind = 'SUBMISSION'
         LIMIT 1`,
        [numericId],
      )

      if (attRes.rows.length === 0) {
        res.status(404).json({ message: 'Attachment not found.' })
        return
      }

      const att = attRes.rows[0]

      // Ownership check: employee-only users can only download their own files
      if (isEmployeeOnly(req) && !(await userOwnsSubmission(id, req.user!))) {
        res.status(403).json({ message: 'Access denied: You may only download your own files.' })
        return
      }

      // Allow selecting a specific multi-file attachment via ?filename=... (matches stored filename or originalName)
      const requestedFilename = typeof req.query.filename === 'string' ? path.basename(req.query.filename) : ''
      const fileLookup = new Map<string, { stored: string; original: string }>()
      if (att.file_path) {
        const stored = path.basename(att.file_path)
        fileLookup.set(stored, { stored, original: stored })
      }
      if (att.history && Array.isArray(att.history.attachments)) {
        for (const item of att.history.attachments) {
          const rawStored = item?.storedFilename || item?.filename
          if (rawStored) {
            const stored = path.basename(String(rawStored))
            const original = path.basename(String(item.originalName || item.filename || stored))
            fileLookup.set(stored, { stored, original })
            fileLookup.set(original, { stored, original })
            if (item?.filename) {
              fileLookup.set(path.basename(String(item.filename)), { stored, original })
            }
          }
        }
      }

      const matchedEntry = requestedFilename
        ? fileLookup.get(requestedFilename)
        : att.file_path
          ? fileLookup.get(path.basename(att.file_path))
          : undefined

      const storedFilename = matchedEntry?.stored || ''
      const displayFilename = matchedEntry?.original || storedFilename

      if (!storedFilename) {
        res.status(404).json({ message: 'No physical file associated with this attachment.' })
        return
      }

      const filePath = path.resolve(storageConfig.uploadDir, storedFilename)

      // Prevent path traversal
      if (!filePath.startsWith(path.resolve(storageConfig.uploadDir))) {
        res.status(403).json({ message: 'Access denied.' })
        return
      }

      const ext = path.extname(storedFilename).toLowerCase()
      const contentType =
        ext === '.pdf'
          ? 'application/pdf'
          : ext === '.png'
            ? 'image/png'
            : ext === '.jpg' || ext === '.jpeg'
              ? 'image/jpeg'
              : 'application/octet-stream'

      const disposition = req.query.download === '1' ? 'attachment' : 'inline'

      if (fs.existsSync(filePath)) {
        res.setHeader('Content-Type', contentType)
        res.setHeader('Content-Disposition', `${disposition}; filename="${displayFilename}"`)
        const fileStream = fs.createReadStream(filePath)
        fileStream.pipe(res)
        return
      }

      // Ephemeral container disk fallback (e.g., Railway redeploys): serve persisted blob from PostgreSQL documents.history.fileBlobs
      const blobRes = await pool.query(
        `SELECT d.history->'fileBlobs'->$2 AS blob
         FROM documents d
         WHERE d.id = $1 AND d.record_kind = 'SUBMISSION'
         LIMIT 1`,
        [numericId, storedFilename],
      )
      const storedBlob = blobRes.rows[0]?.blob
      if (storedBlob && typeof storedBlob.base64 === 'string' && storedBlob.base64.length > 0) {
        const buffer = Buffer.from(storedBlob.base64, 'base64')
        // Best-effort local disk cache warm-up for subsequent reads
        try {
          fs.mkdirSync(path.dirname(filePath), { recursive: true })
          fs.writeFileSync(filePath, buffer)
        } catch {
          // ignore if container disk is read-only
        }
        res.setHeader('Content-Type', storedBlob.mimeType || contentType)
        res.setHeader('Content-Disposition', `${disposition}; filename="${displayFilename}"`)
        res.setHeader('Content-Length', String(buffer.length))
        res.status(200).send(buffer)
        return
      }

      res.status(404).json({
        message:
          'Uploaded file is no longer on the server (it was uploaded before persistent storage was enabled). Please ask the employee to re-upload or resubmit the file.',
      })
    } catch (err) {
      console.error('[attachmentsController] downloadFile error:', err)
      res.status(500).json({ message: 'Failed to download file.' })
    }
  },
}
