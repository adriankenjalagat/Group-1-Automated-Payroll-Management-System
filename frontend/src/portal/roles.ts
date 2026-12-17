import type { IconName } from "../MsuPayroll"
import type { Role } from "../auth/mockData"

export type PortalRole = Exclude<Role, "System Administrator">
export type NavItem = {
  id: string
  label: string
  icon: IconName
  description: string
  /** Hidden from the sidebar menu while remaining routable when opened from a parent list/action. */
  hiddenInNav?: boolean
}

export const portalRoles: PortalRole[] = [
  "Employee",
  "Immediate Supervisor",
  "HR Office",
  "Accounting",
  "Accountant",
  "Cost Center Signatory",
  "Budget Office",
  "Office of the Chancellor",
  "Cashier",
]

export const portalName: Record<PortalRole, string> = {
  Employee: "Employee",
  "Immediate Supervisor": "Immediate Supervisor",
  "HR Office": "HR Office",
  Accounting: "Accounting Office",
  Accountant: "Accountant",
  "Cost Center Signatory": "Cost Center Signatory",
  "Budget Office": "Budget Office",
  "Office of the Chancellor": "Chancellor",
  Cashier: "Cashier",
}

const dash = (description: string): NavItem => ({
  id: "dashboard",
  label: "Dashboard",
  icon: "dashboard",
  description,
})

export const roleNav: Record<PortalRole, NavItem[]> = {
  Employee: [
    dash(
      "View your assigned payroll type, submit required documents, and track payroll release updates.",
    ),
    {
      id: "submissions",
      label: "My Submissions",
      icon: "clipboard",
      description:
        "Prepare, submit, and manage your payroll supporting documents and official HR forms.",
    },
    {
      id: "status",
      label: "Submission Status",
      icon: "clock",
      description:
        "Track the review progress of a selected payroll document submission.",
      hiddenInNav: true,
    },
    {
      id: "payslips",
      label: "My Payslips",
      icon: "mail",
      description:
        "View and print your official payslips once payroll has been released.",
    },
    {
      id: "notifications",
      label: "Notifications",
      icon: "bell",
      description:
        "Updates about your submissions and released payroll payslips.",
      hiddenInNav: true,
    },
    {
      id: "account",
      label: "My Account",
      icon: "user",
      description:
        "Manage your personal information and account security.",
      hiddenInNav: true,
    },
  ],
  "Immediate Supervisor": [
    dash(
      "Overview of employee payroll submissions awaiting Supervisor validation.",
    ),
    {
      id: "pending",
      label: "Pending Submissions",
      icon: "clipboard",
      description:
        "Review and validate employee payroll document submissions.",
    },
    {
      id: "verification",
      label: "Document Verification",
      icon: "check",
      description:
        "Review the selected submission, attachments, and record your Supervisor decision.",
      hiddenInNav: true,
    },
    {
      id: "notifications",
      label: "Notifications",
      icon: "bell",
      description:
        "Updates about employee submissions awaiting Supervisor review.",
      hiddenInNav: true,
    },
    {
      id: "account",
      label: "My Account",
      icon: "user",
      description:
        "Manage your personal information and account security.",
      hiddenInNav: true,
    },
  ],
  "HR Office": [
    dash(
      "Overview of document verification and electronic transmittals to Accounting.",
    ),
    {
      id: "verification",
      label: "Document Verification",
      icon: "check",
      description:
        "Review and verify Supervisor-validated employee payroll submissions.",
    },
    {
      id: "transmittals",
      label: "Transmittals",
      icon: "link",
      description:
        "Prepare and issue electronic transmittals of verified submissions to Accounting.",
    },
    {
      id: "notifications",
      label: "Notifications",
      icon: "bell",
      description:
        "Updates about Supervisor-validated submissions and HR transmittals.",
      hiddenInNav: true,
    },
    {
      id: "account",
      label: "My Account",
      icon: "user",
      description:
        "View your account information and manage security settings.",
      hiddenInNav: true,
    },
  ],
  Accounting: [
    dash(
      "Overview of payroll preparation and Disbursement Voucher checking.",
    ),
    {
      id: "management",
      label: "Payroll Management",
      icon: "sliders",
      description:
        "Create payroll drafts from HR transmittals and mark them for approval.",
    },
    {
      id: "computation",
      label: "Payroll Computation",
      icon: "clipboard",
      description:
        "Review computed payroll lines for a selected draft.",
      hiddenInNav: true,
    },
    {
      id: "vouchers",
      label: "Disbursement Vouchers",
      icon: "mail",
      description:
        "Review, check, preview Appendix 32, and forward Disbursement Vouchers to the Accountant.",
    },
    {
      id: "notifications",
      label: "Notifications",
      icon: "bell",
      description:
        "Updates about HR transmittals, approvals, and Disbursement Vouchers.",
      hiddenInNav: true,
    },
    {
      id: "account",
      label: "My Account",
      icon: "user",
      description:
        "View your account information and manage security settings.",
      hiddenInNav: true,
    },
  ],
  Accountant: [
    dash(
      "Overview of Disbursement Vouchers awaiting Accountant certification.",
    ),
    {
      id: "dv-review",
      label: "DV Review",
      icon: "mail",
      description:
        "Inspect Appendix 32 and certify forwarded Disbursement Vouchers.",
    },
    {
      id: "notifications",
      label: "Notifications",
      icon: "bell",
      description:
        "Updates about Disbursement Vouchers awaiting Accountant review.",
      hiddenInNav: true,
    },
    {
      id: "account",
      label: "My Account",
      icon: "user",
      description:
        "View account information and security settings.",
      hiddenInNav: true,
    },
  ],
  "Cost Center Signatory": [
    dash(
      "Overview of Payroll and ORAS/BURAS approval requests assigned to your Cost Center.",
    ),
    {
      id: "pending",
      label: "Pending Approvals",
      icon: "clipboard",
      description:
        "Review and approve Payroll and ORAS/BURAS requests.",
    },
    {
      id: "review",
      label: "Document Review",
      icon: "check",
      description:
        "Review the selected Payroll or ORAS/BURAS request and record your decision.",
      hiddenInNav: true,
    },
    {
      id: "notifications",
      label: "Notifications",
      icon: "bell",
      description:
        "Updates about Payroll and ORAS/BURAS requests requiring your approval.",
      hiddenInNav: true,
    },
    {
      id: "account",
      label: "My Account",
      icon: "user",
      description:
        "View account information and security settings.",
      hiddenInNav: true,
    },
  ],
  "Budget Office": [
    dash(
      "Overview of approved payrolls awaiting ORAS/BURAS preparation.",
    ),
    {
      id: "approved",
      label: "Approved Payrolls",
      icon: "check",
      description:
        "Select Cost Center-approved payrolls and prepare ORAS/BURAS documents.",
    },
    {
      id: "oras",
      label: "ORAS/BURAS Preparation",
      icon: "clipboard",
      description:
        "Review pre-filled ORAS/BURAS details, preview the official form, and mark for approval.",
      hiddenInNav: true,
    },
    {
      id: "notifications",
      label: "Notifications",
      icon: "bell",
      description:
        "Updates about approved payrolls ready for ORAS/BURAS preparation.",
      hiddenInNav: true,
    },
    {
      id: "account",
      label: "My Account",
      icon: "user",
      description:
        "View account information and security settings.",
      hiddenInNav: true,
    },
  ],
  "Office of the Chancellor": [
    dash(
      "Overview of Accountant-certified Disbursement Vouchers awaiting final Chancellor approval.",
    ),
    {
      id: "dv",
      label: "DV Review",
      icon: "mail",
      description:
        "Inspect Appendix 32 and grant final approval on certified Disbursement Vouchers.",
    },
    {
      id: "notifications",
      label: "Notifications",
      icon: "bell",
      description:
        "Updates about Disbursement Vouchers awaiting final Chancellor approval.",
      hiddenInNav: true,
    },
    {
      id: "account",
      label: "My Account",
      icon: "user",
      description:
        "View account information and security settings.",
      hiddenInNav: true,
    },
  ],
  Cashier: [
    dash(
      "Overview of Chancellor-approved payrolls ready for document preview and release.",
    ),
    {
      id: "generated-documents",
      label: "Generated Documents",
      icon: "clipboard",
      description:
        "Preview and print the official MSU–Naawan Payroll Form, DV, and ADA/ADCA documents.",
    },
    {
      id: "payroll-release",
      label: "Payroll Release",
      icon: "check",
      description:
        "Review Ready for Release payrolls, confirm acknowledgments, and mark as Released.",
    },
    {
      id: "notifications",
      label: "Notifications",
      icon: "bell",
      description:
        "Updates about Chancellor-approved payroll bundles ready for release.",
      hiddenInNav: true,
    },
    {
      id: "account",
      label: "My Account",
      icon: "user",
      description:
        "View account information and security settings.",
      hiddenInNav: true,
    },
  ],
}
