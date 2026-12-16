import { apiClient } from './client'

export interface DocumentRequirementItem {
  id: string
  dbId?: number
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

export const payrollRequirementsApi = {
  getAll: (payrollTypeId?: string): Promise<DocumentRequirementItem[]> => {
    const query = payrollTypeId ? `?payrollTypeId=${encodeURIComponent(payrollTypeId)}` : ''
    return apiClient.get<DocumentRequirementItem[]>(`/payroll-requirements${query}`)
  },

  create: (payload: {
    payrollTypeId: string
    name: string
    description?: string
    type: 'Mandatory' | 'Conditional'
    trigger?: string | null
    source?: string
    office?: string
    confirmation?: 'Pending Confirmation' | 'Confirmed'
    effectiveDate?: string
  }): Promise<{ message: string; requirement: DocumentRequirementItem }> => {
    return apiClient.post('/payroll-requirements', payload)
  },

  update: (
    id: string,
    payload: {
      payrollTypeId?: string
      name: string
      description?: string
      type: 'Mandatory' | 'Conditional'
      trigger?: string | null
      source?: string
      office?: string
      confirmation?: 'Pending Confirmation' | 'Confirmed'
      effectiveDate?: string
    },
  ): Promise<{ message: string; requirement: DocumentRequirementItem }> => {
    return apiClient.put(`/payroll-requirements/${encodeURIComponent(id)}`, payload)
  },

  deactivate: (id: string): Promise<{ message: string; requirement: DocumentRequirementItem }> => {
    return apiClient.patch(`/payroll-requirements/${encodeURIComponent(id)}/deactivate`, {})
  },
}
