import { apiClient } from './client'

export interface DisbursementRecord {
  id: number
  payrollId: number
  method: 'Bank Transfer' | 'Cash'
  status: 'Scheduled' | 'Released'
  dvNumber?: string
  totalAmount?: number
  releasedAt?: string
}

export const disbursementApi = {
  getAll: (): Promise<DisbursementRecord[]> => {
    return apiClient.get<DisbursementRecord[]>('/disbursement')
  },

  getByPayroll: (payrollId: number | string): Promise<DisbursementRecord[]> => {
    return apiClient.get<DisbursementRecord[]>(`/disbursement/payroll/${payrollId}`)
  },

  getDv: (payrollId: number | string): Promise<any> => {
    return apiClient.get(`/disbursement/dv/${payrollId}`)
  },

  updateDv: (
    payrollId: number | string,
    payload: {
      action: 'CHECK' | 'FORWARD_ACCOUNTANT'
      activeRoutingInstance?: string
      remarks?: string
    },
  ): Promise<{ message: string; dvId: number; dvNo: string; workflow: any }> => {
    return apiClient.put(`/disbursement/dv/${payrollId}`, payload)
  },

  getBudgetDoc: (payrollId: number | string): Promise<any> => {
    return apiClient.get(`/disbursement/budget-doc/${payrollId}`)
  },

  saveBudgetDoc: (
    payrollId: number | string,
    payload: {
      action: 'DRAFT' | 'FORWARD'
      document?: Record<string, any>
      reference?: string
      type?: 'ORAS' | 'BURAS'
      amount?: number
      particulars?: string
      notes?: string
      supportReferences?: string[]
    },
  ): Promise<{ message: string; obligationSlipId: number; document: any; workflow: any }> => {
    return apiClient.post(`/disbursement/budget-doc/${payrollId}`, payload)
  },

  getLandbank: (payrollId: number | string): Promise<any> => {
    return apiClient.get(`/disbursement/landbank/${payrollId}`)
  },

  release: (
    payrollId: number | string,
    data?: {
      adaAdcaNumber?: string
      method?: string
      releaseEvent?: Record<string, any>
      auditEvent?: Record<string, any>
      acknowledgments?: Record<string, any>
    },
  ): Promise<{ message: string; disbursement: DisbursementRecord }> => {
    return apiClient.post(`/disbursement/release/${payrollId}`, data || {})
  },
}

