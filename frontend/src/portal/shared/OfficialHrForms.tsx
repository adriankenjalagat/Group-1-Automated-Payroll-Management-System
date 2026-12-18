import { useState } from "react"
import { Button, Icon } from "../../MsuPayroll"
import { Modal } from "../../admin/ui"
import logo from "../../assets/logo.png"
import { MSU_OFFICIAL_SIGNATORIES } from "./msuTemplates"
import { printActiveDocument } from "./printDocument"

const paper =
  "print-area rounded-sm border-2 border-slate-900 bg-white text-slate-900 text-[11px] leading-snug shadow-sm overflow-hidden"

function MsuLetterhead({
  formCode,
  formSeries,
  title,
  subtitle,
}: {
  formCode?: string
  formSeries?: string
  title: string
  subtitle?: string
}) {
  return (
    <div className="border-b-2 border-slate-900 p-4 text-center relative">
      {formSeries && (
        <p className="absolute left-3 top-2.5 text-[10px] italic text-slate-700 text-left">
          {formSeries}
        </p>
      )}
      {formCode && (
        <p className="absolute right-3 top-2.5 font-mono text-[10px] font-semibold text-slate-800">
          {formCode}
        </p>
      )}
      <img
        src={logo}
        alt="MSU-Naawan Seal"
        className="mx-auto size-12 mb-1"
      />
      <p className="text-[10px] tracking-wide">Republic of the Philippines</p>
      <p className="text-sm font-bold tracking-wider uppercase text-[#171442]">
        MINDANAO STATE UNIVERSITY AT NAAWAN
      </p>
      <div className="mt-1.5 h-1 w-full bg-gradient-to-r from-[#f6e70b] via-[#2a276e] to-[#f6e70b]" />
      <p className="mt-2 text-base font-extrabold tracking-wide uppercase">
        {title}
      </p>
      {subtitle && <p className="text-[10px] text-slate-600">{subtitle}</p>}
    </div>
  )
}

function MsuFooterBar() {
  return (
    <div className="border-t-2 border-slate-900 bg-slate-50 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-[9px] text-slate-700">
      <span>Pedro Pagalan St., Poblacion, Naawan, Misamis Oriental 9023</span>
      <span className="font-bold italic text-[#2a276e]">
        Forging Minds, Better Tomorrow
      </span>
      <span>oipp@msunaawan.edu.ph · msunaawan.edu.ph</span>
    </div>
  )
}

export function OfficialLeaveForm({
  employeeName = "SANTOS, MARIA",
  office = "Office of the Human Resource Management (OHRM)",
  position = "Administrative Aide",
  salary = "₱25,000.00",
  dateFiled = "01/12/2026",
}: {
  employeeName?: string
  office?: string
  position?: string
  salary?: string
  dateFiled?: string
}) {
  const leaveTypes = [
    "Vacation Leave (Sec. 51, Rule XVI, Omnibus Rules Implementing E.O. No. 292)",
    "Mandatory/Forced Leave (Sec. 25, Rule XVI, Omnibus Rules Implementing E.O. No. 292)",
    "Sick Leave (Sec. 43, Rule XVI, Omnibus Rules Implementing E.O. No. 292)",
    "Maternity Leave (R.A. No. 11210 / IRR issued by CSC, DOLE and SSS)",
    "Paternity Leave (R.A. No. 8187 / CSC MC No. 71, s. 1998, as amended)",
    "Special Privilege Leave (Sec. 21, Rule XVI, Omnibus Rules Implementing E.O. No. 292)",
    "Solo Parent Leave (RA No. 8972 / CSC MC No. 8, s. 2004)",
    "Study Leave (Sec. 68, Rule XVI, Omnibus Rules Implementing E.O. No. 292)",
    "10-Day VAWC Leave (RA No. 9262 / CSC MC No. 15, s. 2005)",
    "Rehabilitation Privilege (Sec. 55, Rule XVI, Omnibus Rules Implementing E.O. No. 292)",
    "Special Leave Benefits for Women (RA No. 9710 / CSC MC No. 25, s. 2010)",
    "Special Emergency (Calamity) Leave (CSC MC No. 2, s. 2012, as amended)",
    "Adoption Leave (R.A. No. 8552)",
  ]
  return (
    <div className={paper}>
      <MsuLetterhead
        formSeries="Civil Service Form No. 6 · Revised 2020"
        formCode="MSUN-OHRM-LAF-____-2026REV00"
        title="Application for Leave"
      />
      <div className="grid grid-cols-2 border-b border-slate-900 divide-x divide-slate-900">
        <div className="p-2">
          <span className="font-semibold">1. OFFICE/DEPARTMENT:</span> {office}
        </div>
        <div className="p-2">
          <span className="font-semibold">2. NAME (Last, First, Middle):</span>{" "}
          {employeeName}
        </div>
      </div>
      <div className="grid grid-cols-3 border-b-2 border-slate-900 divide-x divide-slate-900">
        <div className="p-2">
          <span className="font-semibold">3. DATE OF FILING:</span> {dateFiled}
        </div>
        <div className="p-2">
          <span className="font-semibold">4. POSITION:</span> {position}
        </div>
        <div className="p-2">
          <span className="font-semibold">5. SALARY:</span> {salary}
        </div>
      </div>
      <div className="border-b border-slate-900 bg-slate-100 py-1 text-center font-bold uppercase">
        6. Details of Application
      </div>
      <div className="grid sm:grid-cols-2 border-b border-slate-900 divide-y sm:divide-y-0 sm:divide-x divide-slate-900">
        <div className="p-2.5 space-y-1">
          <p className="font-bold mb-1">6.A TYPE OF LEAVE TO BE AVAILED OF</p>
          {leaveTypes.map((label) => (
            <p key={label} className="flex items-start gap-1.5 text-[10px]">
              <span className="mt-0.5 inline-block size-3 shrink-0 border border-slate-900" />
              <span>{label}</span>
            </p>
          ))}
          <p className="pt-1 text-[10px] italic">Others: ______________________</p>
        </div>
        <div className="p-2.5 space-y-2 text-[10px]">
          <p className="font-bold text-[11px]">6.B DETAILS OF LEAVE</p>
          <div>
            <p className="italic">In case of Vacation/Special Privilege Leave:</p>
            <p>[ ] Within the Philippines _________________________</p>
            <p>[ ] Abroad (Specify) ______________________________</p>
          </div>
          <div>
            <p className="italic">In case of Sick Leave:</p>
            <p>[ ] In Hospital (Specify Illness) ____________________</p>
            <p>[ ] Out Patient (Specify Illness) ___________________</p>
          </div>
          <div>
            <p className="italic">In case of Study Leave / Other Purpose:</p>
            <p>[ ] Completion of Master&apos;s Degree · [ ] BAR/Board Review</p>
            <p>[ ] Monetization of Leave Credits · [ ] Terminal Leave</p>
          </div>
        </div>
      </div>
      <div className="grid sm:grid-cols-2 border-b-2 border-slate-900 divide-y sm:divide-y-0 sm:divide-x divide-slate-900">
        <div className="p-2.5 space-y-1.5">
          <p className="font-bold">6.C NUMBER OF WORKING DAYS APPLIED FOR</p>
          <p>______________________</p>
          <p className="font-semibold">INCLUSIVE DATES:</p>
          <p>______________________</p>
        </div>
        <div className="p-2.5 flex flex-col justify-between">
          <div>
            <p className="font-bold">6.D COMMUTATION</p>
            <p>[ ] Not Requested &nbsp;&nbsp; [ ] Requested</p>
          </div>
          <div className="pt-4 text-center">
            <p className="border-t border-slate-900 pt-1 text-[10px]">
              (Signature of Applicant)
            </p>
          </div>
        </div>
      </div>
      <div className="border-b border-slate-900 bg-slate-100 py-1 text-center font-bold uppercase">
        7. Details of Action on Application
      </div>
      <div className="grid sm:grid-cols-2 border-b border-slate-900 divide-y sm:divide-y-0 sm:divide-x divide-slate-900">
        <div className="p-2.5">
          <p className="font-bold">7.A CERTIFICATION OF LEAVE CREDITS</p>
          <p className="text-[10px] mb-1.5">As of ______________________</p>
          <table className="w-full border border-slate-900 text-[10px]">
            <thead>
              <tr className="border-b border-slate-900 bg-slate-50">
                <th className="p-1 border-r border-slate-900" />
                <th className="p-1 border-r border-slate-900">Vacation Leave</th>
                <th className="p-1">Sick Leave</th>
              </tr>
            </thead>
            <tbody>
              {["Total Earned", "Less this application", "Balance"].map((r) => (
                <tr key={r} className="border-b border-slate-900">
                  <td className="p-1 border-r border-slate-900 font-medium">{r}</td>
                  <td className="p-1 border-r border-slate-900" />
                  <td className="p-1" />
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-4 text-center">
            <p className="font-bold underline">
              {MSU_OFFICIAL_SIGNATORIES.hrDirector.name}
            </p>
            <p className="text-[10px]">(Authorized Officer)</p>
          </div>
        </div>
        <div className="p-2.5 flex flex-col justify-between">
          <div>
            <p className="font-bold">7.B RECOMMENDATION</p>
            <p className="mt-1">[ ] For approval</p>
            <p>[ ] For disapproval due to _________________________</p>
          </div>
          <div className="mt-6 text-center">
            <p className="border-t border-slate-900 pt-1 text-[10px]">
              (Authorized Officer)
            </p>
          </div>
        </div>
      </div>
      <div className="p-3">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <p className="font-bold">7.C APPROVED FOR:</p>
            <p>______ days with pay</p>
            <p>______ days without pay</p>
            <p>______ others (Specify)</p>
          </div>
          <div>
            <p className="font-bold">7.D DISAPPROVED DUE TO:</p>
            <p>________________________________________</p>
          </div>
        </div>
        <div className="mt-5 text-center">
          <p className="font-bold underline">
            {MSU_OFFICIAL_SIGNATORIES.chancellor.formalName}
          </p>
          <p className="text-[10px]">Authorized Signature</p>
        </div>
      </div>
      <MsuFooterBar />
    </div>
  )
}

export function OfficialFsrForm({
  employeeName = "SANTOS, MARIA",
  department = "College of Fisheries & Marine Sciences (CFMS)",
  position = "Instructor I",
  period = "November 2026",
}: {
  employeeName?: string
  department?: string
  position?: string
  period?: string
}) {
  return (
    <div className={paper}>
      <MsuLetterhead
        formSeries="Service Form 8 (Revised No. 1964)"
        formCode="MSUN-OHRM-FSR-____-2026-REV00"
        title="Faculty Service Record"
        subtitle="Office of the Human Resource Management"
      />
      <div className="grid sm:grid-cols-2 border-b border-slate-900 p-2.5 gap-2">
        <p>
          <span className="font-semibold">Name:</span> {employeeName}
        </p>
        <p>
          <span className="font-semibold">Department:</span> {department}
        </p>
        <p>
          <span className="font-semibold">Position:</span> {position}
        </p>
        <p>
          <span className="font-semibold">Period:</span> {period}
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-[10px]">
          <thead>
            <tr className="bg-slate-100 border-b border-slate-900">
              <th rowSpan={2} className="p-1.5 border-r border-slate-900 w-10">
                Date
              </th>
              <th colSpan={6} className="p-1 border-r border-slate-900 text-center">
                NUMBER OF HOURS
              </th>
              <th rowSpan={2} className="p-1.5">
                Remarks (Absent / Leave / OB / Undertime)
              </th>
            </tr>
            <tr className="bg-slate-50 border-b border-slate-900">
              {[
                "Instruction Class",
                "Related Activities",
                "Consultation",
                "Research",
                "Institutional Service",
                "Total",
              ].map((h) => (
                <th key={h} className="p-1 border-r border-slate-900">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 15 }, (_, i) => i + 1).map((day) => (
              <tr key={day} className="border-b border-slate-300">
                <td className="p-1 text-center font-semibold border-r border-slate-900">
                  {day}
                </td>
                <td className="p-1 border-r border-slate-300" />
                <td className="p-1 border-r border-slate-300" />
                <td className="p-1 border-r border-slate-300" />
                <td className="p-1 border-r border-slate-300" />
                <td className="p-1 border-r border-slate-300" />
                <td className="p-1 border-r border-slate-900" />
                <td className="p-1" />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="p-3 border-t-2 border-slate-900 space-y-3">
        <p className="italic">
          This certifies upon my honor that the foregoing is a record of service
          I rendered to the Mindanao State University during the time of{" "}
          <span className="font-semibold underline">{period}</span>.
        </p>
        <div className="grid sm:grid-cols-2 gap-6 pt-3 text-center">
          <div>
            <p className="border-t border-slate-900 pt-1">
              Signature of Faculty Member · Date
            </p>
          </div>
          <div>
            <p className="font-semibold">Certified Correct:</p>
            <p className="mt-4 border-t border-slate-900 pt-1">
              Head of Dept. / Unit &amp; Designation
            </p>
          </div>
        </div>
      </div>
      <MsuFooterBar />
    </div>
  )
}

export function OfficialTravelItineraryForm({
  employeeName = "SANTOS, MARIA",
  position = "Administrative Aide",
  fund = "Fund 01",
}: {
  employeeName?: string
  position?: string
  fund?: string
}) {
  return (
    <div className={paper}>
      <MsuLetterhead
        formCode="MSUN-OACC-IOT-____-REV____"
        title="Itinerary of Travel & Travel Order"
        subtitle="Mindanao State University at Naawan"
      />
      <div className="grid sm:grid-cols-2 border-b border-slate-900 p-2.5 gap-1.5">
        <p>
          <span className="font-semibold">Name:</span> {employeeName}
        </p>
        <p>
          <span className="font-semibold">Fund Cluster:</span> {fund}
        </p>
        <p>
          <span className="font-semibold">Position:</span> {position}
        </p>
        <p>
          <span className="font-semibold">Date of Travel:</span> DD/MM/YYYY
        </p>
        <p>
          <span className="font-semibold">Official Station:</span> Mindanao
          State University at Naawan
        </p>
        <p>
          <span className="font-semibold">Purpose of Travel:</span> Official
          Business
        </p>
      </div>
      <div className="overflow-x-auto border-b border-slate-900">
        <table className="w-full border-collapse text-[10px]">
          <thead>
            <tr className="bg-slate-100 border-b border-slate-900">
              <th className="p-1.5 border-r border-slate-900">Date</th>
              <th className="p-1.5 border-r border-slate-900">
                Places to be Visited (Destination)
              </th>
              <th className="p-1.5 border-r border-slate-900">Departure</th>
              <th className="p-1.5 border-r border-slate-900">Arrival</th>
              <th className="p-1.5 border-r border-slate-900">
                Means of Transport
              </th>
              <th className="p-1.5 border-r border-slate-900 text-right">
                Transport
              </th>
              <th className="p-1.5 border-r border-slate-900 text-right">
                DTE / Per Diem
              </th>
              <th className="p-1.5 border-r border-slate-900 text-right">
                Others
              </th>
              <th className="p-1.5 text-right">Total Amount</th>
            </tr>
          </thead>
          <tbody>
            {[1, 2, 3].map((r) => (
              <tr key={r} className="border-b border-slate-300 h-6">
                <td className="p-1 border-r border-slate-300" />
                <td className="p-1 border-r border-slate-300" />
                <td className="p-1 border-r border-slate-300" />
                <td className="p-1 border-r border-slate-300" />
                <td className="p-1 border-r border-slate-300" />
                <td className="p-1 border-r border-slate-300" />
                <td className="p-1 border-r border-slate-300" />
                <td className="p-1 border-r border-slate-300" />
                <td className="p-1 text-right">₱0.00</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="grid sm:grid-cols-2 p-3 gap-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-900">
        <div className="pr-2 flex flex-col justify-between gap-4">
          <p className="text-[10px]">
            I certify that: (1) I have reviewed the foregoing itinerary, (2) the
            travel is necessary to the service, (3) the period covered is
            reasonable and (4) the expenses claimed are proper.
          </p>
          <div className="text-center pt-3 border-t border-slate-900">
            <p className="font-semibold">Immediate Supervisor</p>
            <p className="text-[10px]">Signature over Printed Name</p>
          </div>
        </div>
        <div className="sm:pl-4 space-y-4 text-center">
          <div>
            <p className="text-left font-semibold">Prepared by:</p>
            <p className="mt-4 border-t border-slate-900 pt-1 text-[10px]">
              {employeeName} · Signature over Printed Name
            </p>
          </div>
          <div>
            <p className="text-left font-semibold">Approved by:</p>
            <p className="mt-3 font-bold">
              {MSU_OFFICIAL_SIGNATORIES.chancellor.name}
            </p>
            <p className="text-[10px]">University Chancellor</p>
          </div>
        </div>
      </div>
      <MsuFooterBar />
    </div>
  )
}

export function OfficialCtoForm({
  employeeName = "SANTOS, MARIA",
  office = "College of Fisheries & Marine Sciences (CFMS)",
  position = "Administrative Aide",
}: {
  employeeName?: string
  office?: string
  position?: string
}) {
  return (
    <div className={paper}>
      <MsuLetterhead
        formSeries="CSC-DBM Joint Circular #2, s. 2004"
        title="Application for Compensatory Time-Off (CTO)"
        subtitle="Office of the Human Resource Management"
      />
      <div className="grid sm:grid-cols-2 border-b border-slate-900 divide-y sm:divide-y-0 sm:divide-x divide-slate-900">
        <div className="p-2">
          <span className="font-semibold">1. Office/Department:</span> {office}
        </div>
        <div className="p-2">
          <span className="font-semibold">2. Name:</span> {employeeName}
        </div>
      </div>
      <div className="grid sm:grid-cols-2 border-b border-slate-900 divide-y sm:divide-y-0 sm:divide-x divide-slate-900">
        <div className="p-2">
          <span className="font-semibold">3. Date of Filing:</span> 01/12/2026
        </div>
        <div className="p-2">
          <span className="font-semibold">4. Position:</span> {position}
        </div>
      </div>
      <div className="p-2.5 border-b border-slate-900">
        <p className="font-bold mb-1">DETAILS OF CTO APPLICATION</p>
        <p className="text-[10px]">
          Inclusive Date(s) of CTO: _____________________ · Number of
          Hours/Days: __________
        </p>
        <p className="mt-2 text-[9px] text-slate-600">
          Note: CTO may be availed in blocks of 4 or 8 hours up to 5 consecutive
          days per single availment.
        </p>
      </div>
      <div className="grid sm:grid-cols-2 border-b border-slate-900 divide-y sm:divide-y-0 sm:divide-x divide-slate-900">
        <div className="p-3 text-center">
          <p className="font-bold text-left">
            CERTIFICATION OF COMPENSATORY OVERTIME CREDITS (COCs)
          </p>
          <p className="text-left text-[10px] mt-1">
            Total COCs: __________ · Remaining COCs: __________
          </p>
          <p className="mt-5 font-bold">
            {MSU_OFFICIAL_SIGNATORIES.hrDirector.name}
          </p>
          <p className="text-[10px]">Director, OHRM</p>
        </div>
        <div className="p-3 text-center flex flex-col justify-between">
          <div className="text-left">
            <p className="font-bold">RECOMMENDATION</p>
            <p className="mt-1">[ ] Approved &nbsp;&nbsp; [ ] Disapproved</p>
          </div>
          <p className="mt-5 border-t border-slate-900 pt-1 text-[10px]">
            Authorized Official / Cost Center Head
          </p>
        </div>
      </div>
      <div className="p-3 text-center">
        <p className="text-left text-[10px]">
          APPROVED FOR: ______ days/hours Compensatory Overtime Credits
        </p>
        <p className="mt-4 font-bold">
          {MSU_OFFICIAL_SIGNATORIES.chancellor.formalName}
        </p>
        <p className="text-[10px]">University Chancellor</p>
      </div>
      <MsuFooterBar />
    </div>
  )
}

export function OfficialClearanceForm({
  employeeName = "SANTOS, MARIA",
  office = "College of Fisheries & Marine Sciences (CFMS)",
  position = "Administrative Aide",
}: {
  employeeName?: string
  office?: string
  position?: string
}) {
  const officers = [
    ["1.a", "Supply and Property Procurement and Management Services", MSU_OFFICIAL_SIGNATORIES.supplyOfficer.name],
    ["1.b", "Human Resource Welfare & Assistance", MSU_OFFICIAL_SIGNATORIES.hrDirector.name],
    ["2.b", "Library Services", MSU_OFFICIAL_SIGNATORIES.librarian.name],
    ["3.a", "Financial Services (Finance & Assets Management)", MSU_OFFICIAL_SIGNATORIES.budgetOfficer.name],
    ["4.a", "Internal Affairs Office / Legal Affairs Office", MSU_OFFICIAL_SIGNATORIES.legalOfficer.name],
  ]
  return (
    <div className={paper}>
      <MsuLetterhead
        formSeries="CS Form No. 7 · Series of 2018"
        title="Clearance Form"
        subtitle="Money, Property, and Work-Related Accountabilities"
      />
      <div className="p-2.5 border-b border-slate-900 space-y-1">
        <p>
          <span className="font-semibold">I. PURPOSE:</span> Clearance from
          money, property and work-related accountabilities ·{" "}
          <span className="font-semibold">TO:</span> MSU at Naawan
        </p>
        <p>
          <span className="font-semibold">Employee:</span> {employeeName} ·{" "}
          <span className="font-semibold">Office:</span> {office} ·{" "}
          <span className="font-semibold">Position:</span> {position}
        </p>
      </div>
      <div className="p-2.5 border-b border-slate-900">
        <p className="font-bold mb-1.5">
          III. CLEARANCE FROM MONEY AND PROPERTY ACCOUNTABILITIES
        </p>
        <table className="w-full border border-slate-900 text-[10px]">
          <thead>
            <tr className="bg-slate-100 border-b border-slate-900">
              <th className="p-1.5 border-r border-slate-900 text-left">
                Unit / Office / Department
              </th>
              <th className="p-1.5 border-r border-slate-900 w-16">Cleared</th>
              <th className="p-1.5 border-r border-slate-900 w-20">
                Not Cleared
              </th>
              <th className="p-1.5 text-left">Name of Clearing Officer</th>
            </tr>
          </thead>
          <tbody>
            {officers.map(([num, unit, officer]) => (
              <tr key={num} className="border-b border-slate-300">
                <td className="p-1.5 border-r border-slate-900">
                  {num} {unit}
                </td>
                <td className="p-1.5 border-r border-slate-900 text-center">
                  [ ]
                </td>
                <td className="p-1.5 border-r border-slate-900 text-center">
                  [ ]
                </td>
                <td className="p-1.5 font-semibold">{officer}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="p-3 text-center">
        <p className="text-left text-[10px]">
          <span className="font-bold">V. CERTIFICATION:</span> I hereby certify
          that this employee is cleared of work-related, money and property
          accountabilities from this agency, including no pending administrative
          case.
        </p>
        <p className="mt-5 font-bold">
          {MSU_OFFICIAL_SIGNATORIES.chancellor.formalName}
        </p>
        <p className="text-[10px]">
          Signature over Printed Name of Agency Head
        </p>
      </div>
      <MsuFooterBar />
    </div>
  )
}

export function OfficialIwarAndCadForm({
  kind,
  employeeName = "SANTOS, MARIA",
  employeeId = "EMP-005",
  office = "College of Fisheries & Marine Sciences (CFMS)",
  position = "Administrative Aide",
}: {
  kind: "IWAR" | "CAD"
  employeeName?: string
  employeeId?: string
  office?: string
  position?: string
}) {
  if (kind === "CAD") {
    return (
      <div className={paper}>
        <MsuLetterhead
          title="Certification of Assumption to Duty"
          subtitle="Office of the Human Resource Management"
        />
        <div className="p-6 space-y-4 text-xs leading-relaxed">
          <p>
            This is to certify that{" "}
            <span className="font-bold underline">{employeeName}</span> has
            assumed the duties and responsibilities as{" "}
            <span className="font-bold underline">{position}</span> of MSU at
            Naawan, effective{" "}
            <span className="font-bold underline">01/01/2026</span>.
          </p>
          <p>This certification is issued to process the employee&apos;s first salary.</p>
          <p>Done in Naawan, Misamis Oriental.</p>
          <div className="grid sm:grid-cols-2 gap-6 pt-6 text-center">
            <div>
              <p className="border-t border-slate-900 pt-1">
                Head of Office / Department / Unit
              </p>
            </div>
            <div>
              <p className="text-[10px] italic">Attested by:</p>
              <p className="mt-2 font-bold">
                PROF. {MSU_OFFICIAL_SIGNATORIES.hrDirector.name}
              </p>
              <p className="text-[10px]">Director, OHRM</p>
            </div>
          </div>
        </div>
        <MsuFooterBar />
      </div>
    )
  }

  return (
    <div className={paper}>
      <MsuLetterhead
        title="Individual Work Accomplishment Report"
        subtitle="For Job Order / Honorarium Claims"
      />
      <div className="grid sm:grid-cols-3 border-b border-slate-900 p-2.5 gap-2">
        <p>
          <span className="font-semibold">Office/Department:</span> {office}
        </p>
        <p>
          <span className="font-semibold">Employee Name:</span> {employeeName}
        </p>
        <p>
          <span className="font-semibold">Employee ID No.:</span> {employeeId}
        </p>
      </div>
      <table className="w-full border-collapse text-[10px]">
        <thead>
          <tr className="bg-slate-100 border-b border-slate-900">
            <th className="p-2 border-r border-slate-900 text-left">
              Task / Activity / Accomplishment
            </th>
            <th className="p-2 border-r border-slate-900 w-28">Status</th>
            <th className="p-2 w-28">Dates</th>
          </tr>
        </thead>
        <tbody>
          {[1, 2, 3, 4, 5].map((i) => (
            <tr key={i} className="border-b border-slate-300 h-7">
              <td className="p-1.5 border-r border-slate-900" />
              <td className="p-1.5 border-r border-slate-900" />
              <td className="p-1.5" />
            </tr>
          ))}
        </tbody>
      </table>
      <div className="grid sm:grid-cols-2 p-4 gap-6 text-center">
        <div>
          <p className="font-semibold">Certified Correct:</p>
          <p className="mt-5 border-t border-slate-900 pt-1 text-[10px]">
            {employeeName} · Date
          </p>
        </div>
        <div>
          <p className="font-semibold">Verified by:</p>
          <p className="mt-5 border-t border-slate-900 pt-1 text-[10px]">
            Immediate Supervisor / Head of Office · Date
          </p>
        </div>
      </div>
      <MsuFooterBar />
    </div>
  )
}

type HrFormKey = "LAF" | "FSR" | "TOF" | "CTO" | "CCF" | "IWAR" | "CAD"

export function OfficialFormsLibraryModal({
  employeeName,
  employeeId,
  office,
  position,
  onClose,
}: {
  employeeName?: string
  employeeId?: string
  office?: string
  position?: string
  onClose: () => void
}) {
  const [selected, setSelected] = useState<HrFormKey>("LAF")
  const forms: { id: HrFormKey; label: string }[] = [
    { id: "LAF", label: "Application for Leave (CS Form 6)" },
    { id: "FSR", label: "Faculty Service Record (FSR)" },
    { id: "TOF", label: "Travel Order & Itinerary" },
    { id: "CTO", label: "Compensatory Time-Off (CTO)" },
    { id: "CCF", label: "Clearance Form (CS Form 7)" },
    { id: "IWAR", label: "Accomplishment Report (IWAR)" },
    { id: "CAD", label: "Assumption to Duty (CAD)" },
  ]

  return (
    <Modal title="Official MSU–Naawan Payroll Attachment Forms" onClose={onClose} wide>
      <div className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
          <div className="flex flex-wrap gap-1.5">
            {forms.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setSelected(f.id)}
                className={`px-3 py-1.5 rounded-control text-xs font-medium cursor-pointer transition-colors border ${
                  selected === f.id
                    ? "bg-accent text-on-accent border-primary font-semibold"
                    : "bg-canvas text-text-muted border-border hover:text-text"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <Button
            type="button"
            variant="secondary"
            onClick={() =>
              printActiveDocument({
                title: `MSU–Naawan · ${forms.find((f) => f.id === selected)?.label ?? "Official Form"}`,
              })
            }
            className="h-9! px-3.5! text-xs!"
          >
            <Icon name="clipboard" size={15} /> Print Form
          </Button>
        </div>

        {selected === "LAF" && (
          <OfficialLeaveForm
            employeeName={employeeName}
            office={office}
            position={position}
          />
        )}
        {selected === "FSR" && (
          <OfficialFsrForm
            employeeName={employeeName}
            department={office}
            position={position}
          />
        )}
        {selected === "TOF" && (
          <OfficialTravelItineraryForm
            employeeName={employeeName}
            position={position}
          />
        )}
        {selected === "CTO" && (
          <OfficialCtoForm
            employeeName={employeeName}
            office={office}
            position={position}
          />
        )}
        {selected === "CCF" && (
          <OfficialClearanceForm
            employeeName={employeeName}
            office={office}
            position={position}
          />
        )}
        {(selected === "IWAR" || selected === "CAD") && (
          <OfficialIwarAndCadForm
            kind={selected}
            employeeName={employeeName}
            employeeId={employeeId}
            office={office}
            position={position}
          />
        )}

        <div className="flex justify-end print:hidden">
          <Button type="button" variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  )
}
