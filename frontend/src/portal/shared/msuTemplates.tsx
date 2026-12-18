import { Button, Icon } from "../../MsuPayroll"
import logo from "../../assets/logo.png"
import { printActiveDocument } from "./printDocument"

export const MSU_OFFICIAL_SIGNATORIES = {
  chancellor: {
    name: "ELNOR C. ROA, PhD",
    formalName: "DR. ELNOR C. ROA",
    title: "University Chancellor",
    roleLine: "Head of Agency/Authorized Representative",
  },
  accountant: {
    name: "JEANLY V. PABERECIO, CPA",
    title: "Accountant III",
    roleLine: "Head, Accounting Unit/Authorized Representative",
  },
  budgetOfficer: {
    name: "NELVIE B. JUEZAN, CPA",
    title: "Acting Budget Officer III",
    roleLine: "Head, Budget Division/Authorized Representative",
  },
  hrDirector: {
    name: "DELYN M. BUCAY, DM-HRM",
    title: "Director, OHRM",
    roleLine: "Office of the Human Resource Management",
  },
  supplyOfficer: {
    name: "RYAN N. GOMEZ",
    title: "Supply and Property Procurement and Management Services",
  },
  librarian: {
    name: "ETHELYN A. MAGLANGIT",
    title: "Library Services",
  },
  legalOfficer: {
    name: "ATTY. JASMIN B. ABREA",
    title: "Internal Affairs Office / Legal Affairs Office",
  },
} as const

export const MSU_OFFICIAL_OFFICES: string[] = [
  "Office of the Chancellor",
  "Office of the University Secretary (OUS)",
  "Office of the Internal Audit Services (OIAS)",
  "Office of the Legal Services (OLS)",
  "Office of the Information, Press and Publication (OIPP)",
  "Office of the Records and Archives (ORA)",
  "Enterprise Development and Resource Management Office (EDRMO)",
  "Office of the Vice Chancellor for Academic Affairs (OVCAA)",
  "Office of the University Registrar (OUR)",
  "Office of Gender and Development (GAD)",
  "Office of the University Library (OUL)",
  "Office of the National Service Training Program (NSTP)",
  "College of Business & Information Technology (CBIT)",
  "College of Environmental and Life Sciences (CELS)",
  "College of Education and Social Sciences (CESS)",
  "College of Fisheries & Marine Sciences (CFMS)",
  "Office of the Vice Chancellor for Strategic Planning and Initiatives (OVCSPI)",
  "Office of the Information and Communication Technology Center (ICTC)",
  "Office of the Institutional Planning and Development (OIPD)",
  "Office of the Quality Assurance and Management System (OQAMS)",
  "Office of the Monitoring and Evaluation (OME)",
  "Office of the Vice Chancellor for Administration and Finance (OVCAF)",
  "Administrative Services Division (ASD)",
  "Office of the Infirmary Hospital",
  "Office of the Human Resource Management (OHRM)",
  "Office of the Supply and Property Management (OSPM)",
  "Office of the General Services (OGS)",
  "Office of the Security and Investigation",
  "Office of the Disaster and Risk Management (OCDRM)",
  "Financial Management Services Division (FMSD)",
  "Office of the Vice Chancellor for Student Affairs and Services (OVCSAS)",
  "Office of Student Institutional Programs and Services (OSIPS)",
  "Office of Student Development (OSD)",
  "Office of Student Welfare (OSW)",
  "Office of the Vice Chancellor for Research, Innovation and Global Engagement (OVCRIGE)",
  "Office of the Global Engagement and Partnership (OGEP)",
  "Office of the Technical and Support Services (OTSS)",
  "Office of the Extension Services (OES)",
  "Office of the Research and Publication Services (ORPS)",
]

export const HR_PAYROLL_ATTACHMENT_FORMS = [
  {
    code: "DTR",
    name: "Daily Time Record (DTR)",
    applicability: "Permanent, Contractual, and Job Order Staff",
    formCode: "CS Form 48",
  },
  {
    code: "FSR",
    name: "Faculty Service Record (FSR)",
    applicability: "Faculty Employees",
    formCode: "MSUN-OHRM-FSR-____-2026-REV00 (Service Form 8)",
  },
  {
    code: "CCF",
    name: "Campus Clearance Form / Civil Service Clearance Form",
    applicability: "Last Salary (Job Order) / 1st Salary & Separation (Contractual & Permanent)",
    formCode: "CS Form No. 7, Series of 2018",
  },
  {
    code: "CAD",
    name: "Certification of Assumption to Duty",
    applicability: "First Salary",
    formCode: "OHRM-CAD",
  },
  {
    code: "CTO",
    name: "Request for Overtime Works & Application for Compensatory Time-Off (CTO)",
    applicability: "When availing CTO / Overtime Credits",
    formCode: "CSC-DBM Joint Circular #2, s. 2004",
  },
  {
    code: "IWAR",
    name: "Individual Work Accomplishment Report",
    applicability: "Job Order / Honorarium Claims",
    formCode: "OHRM-IWAR",
  },
  {
    code: "LAF",
    name: "Application for Leave",
    applicability: "When on Leave of Absence",
    formCode: "CS Form No. 6, Revised 2020 (MSUN-OHRM-LAF-____-2026REV00)",
  },
  {
    code: "TOF",
    name: "Travel Order Form, Itinerary of Travel & Certification of Travel Completed",
    applicability: "When on Official Travel",
    formCode: "MSUN-OACC-IOT-____-REV____",
  },
] as const

const peso = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
})

function formatDmy(value?: string) {
  const date = value ? new Date(value) : new Date()
  if (Number.isNaN(date.getTime())) return value ?? ""
  const dd = String(date.getDate()).padStart(2, "0")
  const mm = String(date.getMonth() + 1).padStart(2, "0")
  const yyyy = date.getFullYear()
  return `${dd}/${mm}/${yyyy}`
}

export function OfficialOrasBurasForm({
  type,
  reference,
  date,
  fund,
  payee,
  costCenter,
  responsibilityCenter,
  particulars,
  mfoPap = "General Administration and Support (GAS)",
  uacsCode = "5-01-01-010 (Salaries and Wages — Regular)",
  amount,
  requestingHead = "Head, Requesting Office / Cost Center Signatory",
  requestingPosition = "Head, Requesting Office/Authorized Representative",
  showPrint = true,
}: {
  type: "ORAS" | "BURAS"
  reference: string
  date?: string
  fund: string
  payee: string
  costCenter: string
  responsibilityCenter?: string
  particulars: string
  mfoPap?: string
  uacsCode?: string
  amount: number
  requestingHead?: string
  requestingPosition?: string
  showPrint?: boolean
}) {
  const isBuras = type === "BURAS"
  return (
    <div className="grid gap-3">
      {showPrint && (
        <div className="flex justify-end print:hidden">
          <Button
            type="button"
            variant="secondary"
            onClick={() =>
              printActiveDocument({
                title: `MSU–Naawan · ${type} (${reference})`,
              })
            }
            className="h-9! px-3.5! text-xs!"
          >
            <Icon name="clipboard" size={15} /> Print {type} Form
          </Button>
        </div>
      )}
      <div className="print-area rounded-sm border-2 border-slate-900 bg-white text-slate-900 text-xs overflow-hidden shadow-sm">
        {/* University Header */}
        <div className="border-b border-border-strong p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img src={logo} alt="MSU-Naawan seal" className="size-11 shrink-0" />
            <div>
              <p className="text-[0.6875rem] uppercase tracking-wide text-text-muted">
                Republic of the Philippines
              </p>
              <p className="text-sm font-bold tracking-tight">
                MINDANAO STATE UNIVERSITY AT NAAWAN
              </p>
              <p className="text-[0.6875rem] text-text-muted">
                Poblacion, Naawan, Misamis Oriental 9023
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-sm font-bold">
              {isBuras
                ? "BUDGET UTILIZATION REQUEST AND STATUS"
                : "OBLIGATION REQUEST AND STATUS"}
            </p>
            <p className="mt-1 font-mono text-xs font-semibold">
              {type} No.: {reference}
            </p>
            <p className="text-[0.6875rem] text-text-muted">
              Date: {formatDmy(date)} · Fund Cluster: {fund.replace(/^F/i, "Fund ")}
            </p>
          </div>
        </div>

        {/* Payee / Cost Center / Address */}
        <div className="grid sm:grid-cols-2 border-b border-border-strong divide-y sm:divide-y-0 sm:divide-x divide-border">
          <div className="p-3 grid gap-1.5">
            <p>
              <span className="font-semibold">Payee:</span> {payee}
            </p>
            <p>
              <span className="font-semibold">Cost Center:</span> {costCenter}
            </p>
            <p>
              <span className="font-semibold">Address:</span> Poblacion, Naawan,
              Misamis Oriental
            </p>
          </div>
          <div className="p-3 grid gap-1.5">
            <p>
              <span className="font-semibold">Obligation No.:</span> {reference}
            </p>
            <p>
              <span className="font-semibold">Date:</span> {formatDmy(date)}
            </p>
            <p>
              <span className="font-semibold">Fund Cluster:</span> {fund}
            </p>
          </div>
        </div>

        {/* Line Items Table */}
        <div className="overflow-x-auto border-b border-border-strong">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-canvas border-b border-border-strong text-[0.6875rem] uppercase">
                <th className="p-2.5 border-r border-border">
                  Responsibility Center
                </th>
                <th className="p-2.5 border-r border-border">Particulars</th>
                <th className="p-2.5 border-r border-border">MFO/PAP</th>
                <th className="p-2.5 border-r border-border">
                  UACS Object Code / Expenditures
                </th>
                <th className="p-2.5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="p-2.5 border-r border-border align-top">
                  {responsibilityCenter || costCenter}
                </td>
                <td className="p-2.5 border-r border-border align-top">
                  {particulars}
                </td>
                <td className="p-2.5 border-r border-border align-top">
                  {mfoPap}
                </td>
                <td className="p-2.5 border-r border-border align-top">
                  {uacsCode}
                </td>
                <td className="p-2.5 text-right font-semibold tabular-nums align-top">
                  {peso.format(amount)}
                </td>
              </tr>
            </tbody>
            <tfoot>
              <tr className="border-t border-border-strong bg-canvas font-bold">
                <td colSpan={4} className="p-2.5 text-right border-r border-border">
                  TOTAL
                </td>
                <td className="p-2.5 text-right tabular-nums">
                  {peso.format(amount)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Boxes A & B */}
        <div className="grid sm:grid-cols-2 border-b border-border-strong divide-y sm:divide-y-0 sm:divide-x divide-border-strong">
          <div className="p-3.5 flex flex-col justify-between gap-4">
            <p className="leading-relaxed">
              <span className="font-bold">A. Certified:</span> Charges to{" "}
              {isBuras ? "appropriation/budget" : "appropriation/allotment"} are
              necessary, lawful and under my direct supervision; and supporting
              documents valid, proper and legal.
            </p>
            <div className="pt-4 border-t border-border text-center">
              <p className="font-bold uppercase">{requestingHead}</p>
              <p className="text-[0.6875rem] text-text-muted">
                {requestingPosition}
              </p>
              <p className="mt-1 text-[0.6875rem] text-text-muted">
                Date: {formatDmy(date)}
              </p>
            </div>
          </div>
          <div className="p-3.5 flex flex-col justify-between gap-4">
            <p className="leading-relaxed">
              <span className="font-bold">B. Certified:</span>{" "}
              {isBuras
                ? "Budget available and utilized for the purpose/adjustment necessary as indicated above."
                : "Allotment available and obligated for the purpose/adjustment necessary as indicated above."}
            </p>
            <div className="pt-4 border-t border-border text-center">
              <p className="font-bold uppercase">
                {MSU_OFFICIAL_SIGNATORIES.budgetOfficer.name}
              </p>
              <p className="text-[0.6875rem] font-medium">
                {MSU_OFFICIAL_SIGNATORIES.budgetOfficer.title}
              </p>
              <p className="text-[0.6875rem] text-text-muted">
                {MSU_OFFICIAL_SIGNATORIES.budgetOfficer.roleLine}
              </p>
              <p className="mt-1 text-[0.6875rem] text-text-muted">
                Date: {formatDmy(date)}
              </p>
            </div>
          </div>
        </div>

        {/* Box C: Status of Utilization */}
        <div className="p-3 bg-canvas/60">
          <p className="font-bold mb-2">C. Status of Utilization</p>
          <div className="overflow-x-auto">
            <table className="w-full text-left border border-border text-[0.6875rem]">
              <thead>
                <tr className="bg-canvas border-b border-border">
                  <th className="p-1.5 border-r border-border">Date</th>
                  <th className="p-1.5 border-r border-border">Particulars</th>
                  <th className="p-1.5 border-r border-border">
                    ORS/JEV/RCI/RADAI No.
                  </th>
                  <th className="p-1.5 border-r border-border text-right">
                    Utilization
                  </th>
                  <th className="p-1.5 border-r border-border text-right">
                    Payment
                  </th>
                  <th className="p-1.5 text-right">
                    Balance (Not Yet Due / Due &amp; Demandable)
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="p-1.5 border-r border-border">
                    {formatDmy(date)}
                  </td>
                  <td className="p-1.5 border-r border-border">{particulars}</td>
                  <td className="p-1.5 border-r border-border font-mono">
                    {reference}
                  </td>
                  <td className="p-1.5 border-r border-border text-right tabular-nums">
                    {peso.format(amount)}
                  </td>
                  <td className="p-1.5 border-r border-border text-right tabular-nums">
                    —
                  </td>
                  <td className="p-1.5 text-right tabular-nums">
                    {peso.format(amount)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}

export function OfficialDisbursementVoucherForm({
  dvNo,
  date,
  fund,
  payee,
  tinOrEmployeeNo,
  orsBursNo,
  address = "MSU at Naawan, 9023 Naawan, Misamis Oriental",
  particulars,
  responsibilityCenter,
  mfoPap = "General Administration and Support (GAS)",
  amount,
  modeOfPayment = "ADA",
  journalEntries,
  jevNo,
  adaNo,
}: {
  dvNo: string
  date?: string
  fund: string
  payee: string
  tinOrEmployeeNo?: string
  orsBursNo?: string
  address?: string
  particulars: string
  responsibilityCenter: string
  mfoPap?: string
  amount: number
  modeOfPayment?: "MDS Check" | "Commercial Check" | "ADA" | "Others"
  journalEntries: {
    description: string
    accountCode?: string
    debit: number
    credit: number
  }[]
  jevNo?: string
  adaNo?: string
}) {
  const totalDebit = journalEntries.reduce((s, e) => s + e.debit, 0)
  const totalCredit = journalEntries.reduce((s, e) => s + e.credit, 0)

  return (
    <div className="grid gap-3">
      <div className="flex justify-end print:hidden">
        <Button
          type="button"
          variant="secondary"
          onClick={() =>
            printActiveDocument({
              title: `MSU–Naawan · Disbursement Voucher (${dvNo})`,
            })
          }
          className="h-9! px-3.5! text-xs!"
        >
          <Icon name="clipboard" size={15} /> Print Official DV (Appendix 32)
        </Button>
      </div>
      <div className="print-area rounded-sm border-2 border-slate-900 bg-white text-slate-900 text-xs overflow-hidden shadow-sm">
        <div className="border-b border-border-strong p-4 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <img src={logo} alt="MSU-Naawan seal" className="size-11 shrink-0" />
            <div>
              <p className="text-sm font-bold">
                MINDANAO STATE UNIVERSITY AT NAAWAN
              </p>
              <p className="text-[0.6875rem] text-text-muted">
                9023 Naawan, Misamis Oriental · Entity Name
              </p>
              <p className="mt-1 text-base font-bold tracking-wide">
                DISBURSEMENT VOUCHER
              </p>
            </div>
          </div>
          <div className="text-right space-y-0.5">
            <p className="text-[0.6875rem] italic text-text-muted">
              Appendix 32
            </p>
            <p>
              <span className="font-semibold">Fund Cluster:</span> {fund}
            </p>
            <p>
              <span className="font-semibold">Date:</span> {formatDmy(date)}
            </p>
            <p className="font-mono font-semibold">DV No.: {dvNo}</p>
          </div>
        </div>

        {/* Mode of Payment */}
        <div className="border-b border-border-strong px-4 py-2.5 flex flex-wrap items-center gap-4 bg-canvas/50">
          <span className="font-semibold">Mode of Payment:</span>
          {(["MDS Check", "Commercial Check", "ADA", "Others"] as const).map(
            (mode) => (
              <span key={mode} className="inline-flex items-center gap-1.5">
                <span className="inline-grid size-4 place-items-center border border-border-strong text-[0.625rem] font-bold">
                  {modeOfPayment === mode ? "✓" : ""}
                </span>
                {mode}
              </span>
            ),
          )}
        </div>

        {/* Payee */}
        <div className="grid sm:grid-cols-3 border-b border-border-strong divide-y sm:divide-y-0 sm:divide-x divide-border">
          <div className="p-3 sm:col-span-2">
            <p>
              <span className="font-semibold">Payee:</span> {payee}
            </p>
            <p className="mt-1">
              <span className="font-semibold">Address:</span> {address}
            </p>
          </div>
          <div className="p-3 space-y-1">
            <p>
              <span className="font-semibold">TIN/Employee No.:</span>{" "}
              {tinOrEmployeeNo || "Payroll Batch"}
            </p>
            <p>
              <span className="font-semibold">ORS/BURS No.:</span>{" "}
              {orsBursNo || "—"}
            </p>
          </div>
        </div>

        {/* Particulars */}
        <div className="overflow-x-auto border-b border-border-strong">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-canvas border-b border-border-strong text-[0.6875rem] uppercase">
                <th className="p-2.5 border-r border-border">Particulars</th>
                <th className="p-2.5 border-r border-border">
                  Responsibility Center
                </th>
                <th className="p-2.5 border-r border-border">MFO/PAP</th>
                <th className="p-2.5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="p-2.5 border-r border-border">{particulars}</td>
                <td className="p-2.5 border-r border-border">
                  {responsibilityCenter}
                </td>
                <td className="p-2.5 border-r border-border">{mfoPap}</td>
                <td className="p-2.5 text-right font-semibold tabular-nums">
                  {peso.format(amount)}
                </td>
              </tr>
            </tbody>
            <tfoot>
              <tr className="border-t border-border-strong bg-canvas font-bold">
                <td colSpan={3} className="p-2.5 text-right border-r border-border">
                  Amount Due
                </td>
                <td className="p-2.5 text-right tabular-nums">
                  {peso.format(amount)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Box A */}
        <div className="border-b border-border-strong p-3.5">
          <p>
            <span className="font-bold">A. Certified:</span> Expenses/Cash
            Advance necessary, lawful and incurred under my direct supervision.
          </p>
          <p className="mt-4 text-center font-semibold">
            {MSU_OFFICIAL_SIGNATORIES.chancellor.formalName}
          </p>
          <p className="text-center text-[0.6875rem] text-text-muted">
            Printed Name, Designation and Signature of Supervisor
          </p>
        </div>

        {/* Box B: Accounting Entry */}
        <div className="border-b border-border-strong p-3.5">
          <p className="font-bold mb-2">B. Accounting Entry:</p>
          <table className="w-full text-left border border-border">
            <thead>
              <tr className="bg-canvas border-b border-border text-[0.6875rem] uppercase">
                <th className="p-2 border-r border-border">Account Title</th>
                <th className="p-2 border-r border-border">UACS Code</th>
                <th className="p-2 border-r border-border text-right">Debit</th>
                <th className="p-2 text-right">Credit</th>
              </tr>
            </thead>
            <tbody>
              {journalEntries.map((entry, idx) => (
                <tr key={idx} className="border-b border-border">
                  <td className="p-2 border-r border-border">
                    {entry.description}
                  </td>
                  <td className="p-2 border-r border-border font-mono">
                    {entry.accountCode ?? "—"}
                  </td>
                  <td className="p-2 border-r border-border text-right tabular-nums">
                    {entry.debit > 0 ? peso.format(entry.debit) : ""}
                  </td>
                  <td className="p-2 text-right tabular-nums">
                    {entry.credit > 0 ? peso.format(entry.credit) : ""}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-canvas font-bold">
                <td colSpan={2} className="p-2 text-right border-r border-border">
                  TOTAL
                </td>
                <td className="p-2 text-right border-r border-border tabular-nums">
                  {peso.format(totalDebit)}
                </td>
                <td className="p-2 text-right tabular-nums">
                  {peso.format(totalCredit)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Boxes C & D */}
        <div className="grid sm:grid-cols-2 border-b border-border-strong divide-y sm:divide-y-0 sm:divide-x divide-border-strong">
          <div className="p-3.5 flex flex-col justify-between gap-4">
            <div className="space-y-1">
              <p className="font-bold">C. Certified:</p>
              <p>[✓] Cash available</p>
              <p>[✓] Subject to Authority to Debit Account (when applicable)</p>
              <p>[✓] Supporting documents complete and amount claimed proper</p>
            </div>
            <div className="pt-4 border-t border-border text-center">
              <p className="font-bold">
                {MSU_OFFICIAL_SIGNATORIES.accountant.name}
              </p>
              <p className="text-[0.6875rem] font-medium">
                {MSU_OFFICIAL_SIGNATORIES.accountant.title}
              </p>
              <p className="text-[0.6875rem] text-text-muted">
                {MSU_OFFICIAL_SIGNATORIES.accountant.roleLine}
              </p>
            </div>
          </div>
          <div className="p-3.5 flex flex-col justify-between gap-4">
            <p className="font-bold">D. Approved for Payment:</p>
            <div className="pt-4 border-t border-border text-center">
              <p className="font-bold">
                {MSU_OFFICIAL_SIGNATORIES.chancellor.formalName}
              </p>
              <p className="text-[0.6875rem] font-medium">
                {MSU_OFFICIAL_SIGNATORIES.chancellor.title}
              </p>
              <p className="text-[0.6875rem] text-text-muted">
                {MSU_OFFICIAL_SIGNATORIES.chancellor.roleLine}
              </p>
            </div>
          </div>
        </div>

        {/* Box E */}
        <div className="p-3.5 bg-canvas/60 grid sm:grid-cols-3 gap-2">
          <p>
            <span className="font-bold">E. Receipt of Payment</span> · Check/ADA
            No.: {adaNo || "—"}
          </p>
          <p>
            <span className="font-semibold">Bank Name &amp; Account:</span>{" "}
            LandBank Payroll Account
          </p>
          <p>
            <span className="font-semibold">JEV No.:</span> {jevNo || "—"}
          </p>
        </div>
      </div>
    </div>
  )
}

export function OfficialPayrollForm({
  formReference,
  paymentFor,
  period,
  fund,
  orsBursNo,
  jevNo,
  preparedBy,
  rows,
}: {
  formReference: string
  paymentFor: string
  period: string
  fund: string
  orsBursNo?: string
  jevNo?: string
  preparedBy?: string
  rows: {
    name: string
    position: string
    grossPay: number
    withholdingTax?: number
    netPay: number
  }[]
}) {
  const totalGross = rows.reduce((s, r) => s + r.grossPay, 0)
  const totalTax = rows.reduce((s, r) => s + (r.withholdingTax ?? 0), 0)
  const totalNet = rows.reduce((s, r) => s + r.netPay, 0)
  const showTax = rows.some((r) => (r.withholdingTax ?? 0) > 0)

  return (
    <div className="grid gap-3">
      <div className="flex justify-end print:hidden">
        <Button
          type="button"
          variant="secondary"
          onClick={() =>
            printActiveDocument({
              title: `MSU–Naawan · Official Payroll Form (${period})`,
              landscape: true,
            })
          }
          className="h-9! px-3.5! text-xs!"
        >
          <Icon name="clipboard" size={15} /> Print Official Payroll Form
        </Button>
      </div>
      <div className="print-area rounded-sm border-2 border-slate-900 bg-white text-slate-900 text-xs overflow-hidden shadow-sm">
        <div className="border-b border-border-strong p-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <img src={logo} alt="MSU-Naawan seal" className="size-11 shrink-0" />
              <div>
                <p className="text-base font-bold">PAYROLL</p>
                <p className="text-xs">In Payment for: {paymentFor}</p>
                <p className="text-xs">For the period: {period}</p>
              </div>
            </div>
            <p className="font-mono text-[0.6875rem] text-text-muted">
              MSUN-PAY-{formReference}-2026-REV000
            </p>
          </div>
          <div className="mt-3 flex flex-wrap justify-between gap-2 text-xs">
            <p>
              <span className="font-semibold">Entity Name:</span> MINDANAO STATE
              UNIVERSITY AT NAAWAN
            </p>
            <p>
              <span className="font-semibold">Fund Cluster:</span> {fund}
            </p>
          </div>
          <p className="mt-2 italic text-[0.6875rem] text-text-muted">
            We acknowledge receipt of cash shown opposite our name as full
            compensation for services rendered for the period covered.
          </p>
        </div>

        <div className="overflow-x-auto border-b border-border-strong">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-canvas border-b border-border-strong text-[0.6875rem] uppercase">
                <th className="p-2.5 border-r border-border">NAME</th>
                <th className="p-2.5 border-r border-border">Position</th>
                <th className="p-2.5 border-r border-border text-right">
                  Gross Amount
                </th>
                {showTax && (
                  <th className="p-2.5 border-r border-border text-right">
                    Less: Total Deductions
                  </th>
                )}
                <th className="p-2.5 border-r border-border text-right">
                  Net Amount
                </th>
                <th className="p-2.5">Signature of Recipient</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => (
                <tr key={idx} className="border-b border-border">
                  <td className="p-2.5 border-r border-border font-medium">
                    {row.name}
                  </td>
                  <td className="p-2.5 border-r border-border">
                    {row.position}
                  </td>
                  <td className="p-2.5 border-r border-border text-right tabular-nums">
                    {peso.format(row.grossPay)}
                  </td>
                  {showTax && (
                    <td className="p-2.5 border-r border-border text-right tabular-nums">
                      {peso.format(row.withholdingTax ?? 0)}
                    </td>
                  )}
                  <td className="p-2.5 border-r border-border text-right font-semibold tabular-nums">
                    {peso.format(row.netPay)}
                  </td>
                  <td className="p-2.5 text-text-muted">___________________</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-canvas font-bold">
                <td colSpan={2} className="p-2.5 text-right border-r border-border">
                  TOTAL
                </td>
                <td className="p-2.5 text-right border-r border-border tabular-nums">
                  {peso.format(totalGross)}
                </td>
                {showTax && (
                  <td className="p-2.5 text-right border-r border-border tabular-nums">
                    {peso.format(totalTax)}
                  </td>
                )}
                <td className="p-2.5 text-right border-r border-border tabular-nums">
                  {peso.format(totalNet)}
                </td>
                <td className="p-2.5" />
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Signatory Boxes */}
        <div className="grid sm:grid-cols-3 border-b border-border-strong divide-y sm:divide-y-0 sm:divide-x divide-border">
          <div className="p-3 flex flex-col justify-between gap-4">
            <p className="font-bold">PREPARED BY:</p>
            <div className="text-center pt-3 border-t border-border">
              <p className="font-semibold">{preparedBy || "Accounting Office"}</p>
              <p className="text-[0.6875rem] text-text-muted">
                Signature over Printed Name · Date
              </p>
            </div>
          </div>
          <div className="p-3 flex flex-col justify-between gap-4">
            <p>
              <span className="font-bold">A. CERTIFIED:</span> Services duly
              rendered as stated.
            </p>
            <div className="text-center pt-3 border-t border-border">
              <p className="font-semibold">Authorized Official / Cost Center Head</p>
              <p className="text-[0.6875rem] text-text-muted">
                Signature over Printed Name · Date
              </p>
            </div>
          </div>
          <div className="p-3 flex flex-col justify-between gap-4">
            <p>
              <span className="font-bold">C. APPROVED FOR PAYMENT:</span>{" "}
              {peso.format(totalNet)}
            </p>
            <div className="text-center pt-3 border-t border-border">
              <p className="font-bold">
                {MSU_OFFICIAL_SIGNATORIES.chancellor.name}
              </p>
              <p className="text-[0.6875rem] text-text-muted">
                {MSU_OFFICIAL_SIGNATORIES.chancellor.roleLine}
              </p>
            </div>
          </div>
        </div>

        <div className="grid sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-border">
          <div className="p-3 flex flex-col justify-between gap-4">
            <p>
              <span className="font-bold">B. CERTIFIED:</span> Supporting
              documents complete and proper; and cash available in the amount of{" "}
              <span className="font-semibold">{peso.format(totalNet)}</span>.
            </p>
            <div className="text-center pt-3 border-t border-border">
              <p className="font-bold">
                {MSU_OFFICIAL_SIGNATORIES.accountant.name}
              </p>
              <p className="text-[0.6875rem] text-text-muted">
                Head of Accounting Division/Unit
              </p>
            </div>
          </div>
          <div className="p-3 flex flex-col justify-between gap-4">
            <p>
              <span className="font-bold">D. CERTIFIED:</span> Each employee
              whose name appears on the payroll has been paid the amount as
              indicated opposite his/her name.
            </p>
            <div className="text-center pt-3 border-t border-border">
              <p className="font-semibold">Disbursing Officer / Cashier</p>
              <p className="text-[0.6875rem] text-text-muted">
                Signature over Printed Name · Date
              </p>
            </div>
          </div>
          <div className="p-3 bg-canvas/60 space-y-1.5">
            <p>
              <span className="font-semibold">ORS/BURS No.:</span>{" "}
              {orsBursNo || "_______________"}
            </p>
            <p>
              <span className="font-semibold">Date:</span> {formatDmy()}
            </p>
            <p>
              <span className="font-semibold">JEV No.:</span>{" "}
              {jevNo || "_______________"}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

export function OfficialAdaForm({
  adaNo,
  payrollRef,
  dvRef,
  period,
  fund,
  date,
  channel = "LandBank weAccess / LDDAP-ADA",
  employees,
}: {
  adaNo: string
  payrollRef: string
  dvRef: string
  period: string
  fund: string
  date?: string
  channel?: string
  employees: {
    employeeId: string
    name: string
    netPay: number
    bankAccountAvailable: boolean
  }[]
}) {
  const bankEligible = employees.filter((e) => e.bankAccountAvailable)
  const excludedCount = employees.length - bankEligible.length
  const bankTotal = bankEligible.reduce((s, e) => s + e.netPay, 0)

  return (
    <div className="grid gap-3">
      <div className="flex justify-end print:hidden">
        <Button
          type="button"
          variant="secondary"
          onClick={() =>
            printActiveDocument({
              title: `MSU–Naawan · Official ADA / ADCA (${adaNo})`,
            })
          }
          className="h-9! px-3.5! text-xs!"
        >
          <Icon name="clipboard" size={15} /> Print Official ADA / ADCA
        </Button>
      </div>
      <div className="print-area rounded-sm border-2 border-slate-900 bg-white text-slate-900 text-xs overflow-hidden shadow-sm">
        <div className="border-b-2 border-slate-900 p-4 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <img src={logo} alt="MSU-Naawan seal" className="size-11 shrink-0" />
            <div>
              <p className="text-[0.6875rem] uppercase tracking-wide text-slate-600">
                Republic of the Philippines · Land Bank of the Philippines
              </p>
              <p className="text-sm font-bold">
                MINDANAO STATE UNIVERSITY AT NAAWAN
              </p>
              <p className="mt-0.5 text-sm font-extrabold tracking-wide">
                LIST OF DUE AND DEMANDABLE ACCOUNTS PAYABLE — ADVICE TO DEBIT ACCOUNT (LDDAP-ADA / ADCA)
              </p>
            </div>
          </div>
          <div className="text-right space-y-0.5 shrink-0">
            <p className="font-mono font-bold">ADA No.: {adaNo}</p>
            <p>Date: {formatDmy(date)}</p>
            <p>Fund Cluster: {fund}</p>
          </div>
        </div>

        <div className="grid sm:grid-cols-3 border-b border-slate-900 p-3 gap-2 bg-slate-50">
          <p>
            <span className="font-semibold">Payroll Ref:</span> {payrollRef}
          </p>
          <p>
            <span className="font-semibold">DV Ref:</span> {dvRef}
          </p>
          <p>
            <span className="font-semibold">Channel:</span> {channel}
          </p>
          <p>
            <span className="font-semibold">Payroll Period:</span> {period}
          </p>
          <p>
            <span className="font-semibold">Credited Employees:</span>{" "}
            {bankEligible.length}
          </p>
          <p>
            <span className="font-semibold">Excluded (No Bank Acct):</span>{" "}
            {excludedCount}
          </p>
        </div>

        <div className="overflow-x-auto border-b-2 border-slate-900">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-900 text-[0.6875rem] uppercase">
                <th className="p-2 border-r border-slate-900">Employee ID</th>
                <th className="p-2 border-r border-slate-900">Creditor / Employee Name</th>
                <th className="p-2 border-r border-slate-900">LandBank Account</th>
                <th className="p-2 text-right">Net Amount to Credit</th>
              </tr>
            </thead>
            <tbody>
              {bankEligible.map((emp) => (
                <tr key={emp.employeeId} className="border-b border-slate-300">
                  <td className="p-2 border-r border-slate-900 font-mono">
                    {emp.employeeId}
                  </td>
                  <td className="p-2 border-r border-slate-900 font-medium">
                    {emp.name}
                  </td>
                  <td className="p-2 border-r border-slate-900 font-mono text-slate-600">
                    LBP-****-{emp.employeeId.slice(-3)}
                  </td>
                  <td className="p-2 text-right font-semibold tabular-nums">
                    {peso.format(emp.netPay)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-slate-100 font-bold">
                <td colSpan={3} className="p-2.5 text-right border-r border-slate-900">
                  TOTAL AUTHORIZED BANK CREDIT
                </td>
                <td className="p-2.5 text-right tabular-nums">
                  {peso.format(bankTotal)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="grid sm:grid-cols-3 p-3.5 gap-4 text-center">
          <div>
            <p className="text-[10px] text-left font-semibold">Prepared by:</p>
            <p className="mt-5 font-bold">Disbursing Officer / Cashier</p>
            <p className="text-[10px] text-slate-600">Cashier Office</p>
          </div>
          <div>
            <p className="text-[10px] text-left font-semibold">Certified Correct:</p>
            <p className="mt-5 font-bold">{MSU_OFFICIAL_SIGNATORIES.accountant.name}</p>
            <p className="text-[10px] text-slate-600">{MSU_OFFICIAL_SIGNATORIES.accountant.title}</p>
          </div>
          <div>
            <p className="text-[10px] text-left font-semibold">Approved for Bank Credit:</p>
            <p className="mt-5 font-bold">{MSU_OFFICIAL_SIGNATORIES.chancellor.formalName}</p>
            <p className="text-[10px] text-slate-600">{MSU_OFFICIAL_SIGNATORIES.chancellor.title}</p>
          </div>
        </div>
      </div>
    </div>
  )
}
