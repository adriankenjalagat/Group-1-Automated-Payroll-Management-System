import { currentAssignment, type HrEmployee } from '../hr/hrData'
import type { EmployeeRecord } from './config'

/** Derives the default payroll type ID from HR classification and employment type. */
export function defaultPayrollTypeFor(
  classification: 'Staff' | 'Faculty',
  employmentType: string,
): string {
  const emp = employmentType.toLowerCase()
  const isFaculty = classification === 'Faculty'
  if (emp.includes('lecturer')) return 'lecturer-faculty'
  if (emp.includes('job order') || emp === 'jo')
    return isFaculty ? 'job-order-faculty' : 'job-order-staff'
  if (emp.includes('contract'))
    return isFaculty ? 'contractual-faculty' : 'contractual-staff'
  if (emp.includes('temp'))
    return isFaculty ? 'temporary-faculty' : 'temporary-staff'
  return isFaculty ? 'permanent-faculty' : 'permanent-staff'
}

/** Builds the read-only employee view used by Employee pages from the HR-maintained record. */
export function toEmployeeRecord(employee: HrEmployee): EmployeeRecord {
  return {
    name: employee.name,
    employeeId: employee.employeeId,
    classification: employee.classification,
    employmentType: employee.employmentType,
    assignedPayrollTypeId:
      currentAssignment(employee)?.payrollTypeId ??
      defaultPayrollTypeFor(employee.classification, employee.employmentType),
    office: employee.office || undefined,
    supervisor: employee.supervisor?.trim() || 'Alex Rivera',
  }
}
