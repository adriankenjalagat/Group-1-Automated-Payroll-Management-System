import { apiClient } from './client'
import type { Submission } from '../portal/MySubmissions'
import type { VerificationSubmission } from '../portal/hr/DocumentVerification'

export interface SubmissionAttachmentPayload {
  requirementId: string
  filename: string
  originalName?: string
  documentType: string
  available?: boolean
  previewAvailable?: boolean
  uploadedAt?: string
}

export interface SubmissionTransmittalPayload {
  id: string
  issuedAt: string
  issuedBy: string
  receivingOffice?: string
  payrollTypeId: string
  payrollTypeName: string
  payrollPeriod: string
  fund: string
}

export const submissionsApi = {
  getAll: (employeeId?: string): Promise<Submission[]> => {
    const query = employeeId ? `?employeeId=${encodeURIComponent(employeeId)}` : ''
    return apiClient.get<Submission[]>(`/attachments${query}`)
  },

  getVerificationSubmissions: (): Promise<VerificationSubmission[]> => {
    return apiClient.get<VerificationSubmission[]>('/attachments')
  },

  getById: (id: string): Promise<Submission> => {
    return apiClient.get<Submission>(`/attachments/${id}`)
  },

  create: (submission: Partial<Submission> & { attachments?: SubmissionAttachmentPayload[] }): Promise<Submission> => {
    return apiClient.post<Submission>('/attachments', submission)
  },

  update: (
    id: string,
    updateData: Partial<Submission | VerificationSubmission> & {
      attachments?: SubmissionAttachmentPayload[]
      transmittal?: SubmissionTransmittalPayload
      hrVerification?: { verifiedBy: string; verifiedAt: string; remarks?: string }
    },
  ): Promise<Submission> => {
    return apiClient.put<Submission>(`/attachments/${id}`, updateData)
  },

  uploadFile: (formData: FormData): Promise<{ id: number; filename: string; originalName: string; mimeType: string; sizeBytes?: number }> => {
    return apiClient.post('/attachments/upload', formData)
  },

  downloadFileUrl: (id: string | number, filename?: string): string => {
    const base = import.meta.env.VITE_API_URL || 'http://localhost:3000/api'
    const query = filename ? `?filename=${encodeURIComponent(filename)}` : ''
    return `${base}/attachments/${id}/download${query}`
  },
}
