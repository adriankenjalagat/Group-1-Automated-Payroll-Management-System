# QA Test Plan — MSU–Naawan Automated Payroll Management System

This test plan covers Kanban QA tasks **#66–#74** across all **10 user roles** and the **12-stage end-to-end payroll lifecycle**. Each test case includes preconditions, steps, and clear Pass/Fail expected results.

---

## 0. Test Environment & Seeded Accounts

- **Frontend**: `http://localhost:5173` (`npm --prefix frontend run dev`)
- **Backend**: `http://localhost:5000` (`npm --prefix backend run dev`)
- **Database**: PostgreSQL 16 (`docker-compose up -d`)
- **Default Password**: Same as `username` or `Payroll#2026`

| Role | Username | Name | Primary Test Scope |
|---|---|---|---|
| System Administrator | `rbautista` | Ramon Bautista | Users, Roles, Payroll Config, Audit Logs |
| Employee | `msantos` | Maria Santos | Assigned Prompt, Submissions, Official Forms, Payslips |
| Immediate Supervisor | `arivera` | Alex Rivera | Pending Submissions, Validate / Return |
| HR Office | `avillanueva` | Ana Villanueva | Employee Records, Verification, Attendance, Transmittals |
| Accounting | `jdelacruz` | Jose Dela Cruz | Payroll Drafts, Computation, Approval Tracking, DVs |
| Cost Center Signatory | `etorres` | Elena Torres | Payroll Approval (Stage 6) & ORAS/BURAS Approval (Stage 8) |
| Budget Office | `mlim` | Marco Lim | Approved Payrolls, ORAS/BURAS Prep & Tracking |
| Accountant | `accountant.demo` | Staff Accountant | DV Review & Certification (Stage 10) |
| Office of the Chancellor | `tnavarro` | Teresa Navarro | Final DV Approval & Bundle Generation (Stage 11) |
| Cashier | `caquino` | Carlo Aquino | LandBank CSV/TXT, Official ADA, Payroll Release (Stage 12) |

---

## Module 1 — Authentication, Password & RBAC *(Kanban #66)*

| ID | Feature | Test Steps | Expected Result |
|---|---|---|---|
| **AUTH-01** | Valid Sign-In | Sign in with `msantos` and valid password. | Redirects to Employee Portal; JWT stored in `localStorage`; header shows `Employee / Dashboard`. |
| **AUTH-02** | Invalid Credentials | Attempt sign-in with wrong password or unknown username. | Displays clear error alert; does not issue token or navigate. |
| **AUTH-03** | Deactivated / Locked Account | As `rbautista`, deactivate a test user in User Management; attempt sign-in as that user. | Backend returns `423` / blocked error; user cannot access any portal. |
| **AUTH-04** | Change Password (Top-Right Menu) | Open top-right Account Menu → click **Change Password** → test weak password, mismatched confirm, wrong current password, then valid password. | Validation blocks invalid inputs; valid change succeeds and displays confirmation. |
| **AUTH-05** | RBAC — Unauthorized API Call | Using an `Employee` Bearer token, send `GET /api/users` and `POST /api/disbursement/release/1`. | Backend returns `403 Forbidden` on both endpoints. |
| **AUTH-06** | Role Portal Isolation | Sign in as each of the 10 roles and inspect sidebar navigation. | Each role sees only its authorized modules + `Notifications` + `My Account`. |
| **AUTH-07** | Sign Out | Click **Sign Out** from sidebar or top-right Account Menu. | Clears `msu_user` and `msu_token`; returns to Sign-In screen. |

---

## Module 2 — User Management & Employee Records *(Kanban #67)*

| ID | Feature | Test Steps | Expected Result |
|---|---|---|---|
| **EMP-01** | Create User with Payroll Type | As `rbautista`, open **User Management → Add User**, fill First/Last Name, select Role `Employee` and **Assigned Payroll Type** `Payroll for Job Order Staff Employees`, submit. | User saved to PostgreSQL (`POST /users`); employee record created with `employment_type = 'JO'`. |
| **EMP-02** | Duplicate Username Guard | Try creating a user with an existing username (`msantos`). | Shows inline validation error; duplicate account is not created. |
| **EMP-03** | Search & Filter Employees | As `avillanueva` (HR), open **Employee Records**, search by name/ID and filter by classification/status. | Table filters accurately in real time; empty search shows clean empty state. |
| **EMP-04** | 39 Official MSU–Naawan Offices | Open Add/Edit Employee in HR **Employee Records** → open **Office** dropdown. | All 39 official MSU–Naawan offices (Office of the Chancellor through ORPS) are selectable. |
| **EMP-05** | Bank Account Masking | Inspect an employee record with a bank account in `GET /api/employees` and HR UI. | Bank account number is masked (e.g., `******1234`) in standard views. |

---

## Module 3 — Document Submission, Checklists & Verification *(Kanban #68)*

| ID | Feature | Test Steps | Expected Result |
|---|---|---|---|
| **DOC-01** | Tailored Payroll-Type Prompt (Staff) | Sign in as Permanent Staff (`msantos`) → view **Employee Dashboard**. | **Assigned Payroll Type** card displays `Payroll for Permanent Staff Employees` and lists **Daily Time Record (DTR)** as mandatory. |
| **DOC-02** | Tailored Payroll-Type Prompt (Faculty / JO) | Sign in as a Faculty or Job Order employee → view **Employee Dashboard**. | Faculty is prompted for **FSR**; Job Order is prompted for **DTR + IWAR** (never wrong forms). |
| **DOC-03** | Conditional Document Triggers | Click **Submit [Period] Documents** → toggle `Official Travel`, `Leave of Absence`, `CTO`, `First Salary`, and `Last Salary`. | Matching conditional upload slots (`TOF/IOT`, `LAF`, `CTO`, `CAD`, `Clearance`) appear dynamically and are required when checked. |
| **DOC-04** | Official HR Forms Library & Print | In **My Submissions**, click **Official HR Forms** → switch between all 7 tabs (`CS Form 6`, `FSR`, `Travel Order/Itinerary`, `CTO`, `CS Form 7`, `IWAR`, `CAD`) → click **Print Form**. | Each form renders on a crisp white MSU–Naawan paper sheet pre-filled with the employee's name/office/position; print preview isolates only the form. |
| **DOC-05** | Submit & Supervisor Queue Handoff | Upload DTR for `November 2026` → click **Submit** → switch to **Immediate Supervisor (`arivera`)**. | Submission appears in **Pending Submissions**; 12-stage timeline is at **Stage 2 (Supervisor Validation)**. |
| **DOC-06** | Return with Remarks & Resubmit | As `arivera`, click **Return Submission** (verify remarks are mandatory) → switch to `msantos` → click **Fix & Resubmit** → upload corrected file. | Remarks show in red on Employee's timeline; resubmitting keeps version history and returns item to Supervisor queue. |
| **DOC-07** | Supervisor Validate → HR Verification | As `arivera`, click **Validate Submission** → switch to **HR (`avillanueva`)** → open **Document Verification** → click **Verify Submission**. | Timeline advances to **Stage 3 → 4**; HR notification appears; submission moves to **Transmittals** ready queue. |
| **DOC-08** | HR Electronic Transmittal | As `avillanueva`, open **Transmittals** → select verified record(s) → **Prepare Transmittal → Issue Transmittal**. | Transmittal ID generated; status becomes `Transmitted`; timeline advances to **Stage 5 (Accounting)**; Accounting receives notification. |

---

## Module 4 — Payroll Preparation, Computation & Register *(Kanban #69)*

| ID | Feature | Test Steps | Expected Result |
|---|---|---|---|
| **PAY-01** | Create Payroll Draft from Transmittal | As **Accounting (`jdelacruz`)**, open **Payroll Management → Create Payroll Draft** → select `Payroll for Permanent Staff Employees`, `F01`, `November 2026` → **Continue**. | Transmitted employee(s) appear as eligible with no false "Monthly" or "Missing rate" blockers; **Generate Draft Payroll** is enabled. |
| **PAY-02** | Duplicate Draft Guard | Attempt to create a second draft for the exact same Payroll Type + Fund + Period. | Warning alert appears with **View Existing Draft**; **Continue** is disabled. |
| **PAY-03** | Known-Value Computation Check | Verify computed totals for a Permanent Staff employee with `Monthly Rate = ₱25,000.00` (and test Daily/Hourly if applicable). | `Basic Pay = ₱25,000.00`; `Gross Pay = Basic + Adjustments`; `Net Pay = Gross - Deductions`; no `₱NaN` values. |
| **PAY-04** | Recomputation & Versioning | Open **Payroll Computation** → add an adjustment or deduction → click **Recompute**. | Totals update accurately; `computationVersion` increments; change is logged in computation history. |
| **PAY-05** | Mark for Approval | Open **Review for Approval** → click **Mark for Approval**. | Draft stage becomes `For Approval`; timeline advances to **Stage 6 (Cost Center Signatory)**; Cost Center receives notification. |

---

## Module 5 — Multi-Stage Approval Workflow & Status Tracker *(Kanban #70)*

| ID | Feature | Test Steps | Expected Result |
|---|---|---|---|
| **WF-01** | Cost Center Payroll Approval | As **Cost Center Signatory (`etorres`)**, open **Pending Approvals** → review **Payroll** request → click **Approve**. | Request marked `Approved`; payroll automatically appears in **Budget Office → Approved Payrolls**; timeline advances to **Stage 7**. |
| **WF-02** | Cost Center Return with Remarks | On a second test payroll, click **Return** without remarks (verify blocked), then enter remarks and confirm. | Payroll returns to **Accounting** with `Returned` status and visible remarks; Accounting can recompute and resubmit. |
| **WF-03** | Parallel Cost Center Readiness *(BE #50)* | When multiple Cost Centers are required on a batch, approve only 1 of 2. | Batch stays in `Awaiting Cost Center Approval` until **all** required Cost Centers approve, then auto-advances. |
| **WF-04** | 12-Stage Status Tracker Accuracy | Check `PayrollTimeline` on Employee, Accounting (**Approval Tracking**), Budget, and Cashier screens at each stage. | Completed, Current, Returned, and Upcoming stages match the exact live holder and next handoff office. |
| **WF-05** | Post-Approval Data Locking | Attempt to edit a payroll draft or DV after it has been approved/locked. | Edit controls are disabled in UI; backend rejects modification with `400/409` unless formally returned. |

---

## Module 6 — ORAS/BURAS, DV (Appendix 32), LDDAP-ADA & LandBank Export *(Kanban #71)*

| ID | Feature | Test Steps | Expected Result |
|---|---|---|---|
| **FIN-01** | ORAS (Fund 01) vs BURAS (Fund 05/07) | As **Budget Office (`mlim`)**, open **Approved Payrolls → Prepare ORAS/BURAS** on an `F01` payroll (and an `F05` payroll if available). | `F01` defaults to **ORAS**; `F05`/`F07` defaults to **BURAS**; **Amount** and **Particulars** are pre-filled. |
| **FIN-02** | Official ORAS/BURAS Preview & Forward | Click **Preview Document** → inspect official form (`NELVIE B. JUEZAN, CPA`, Box A/B/C, UACS `5-01-01-010`) → click **Mark for Approval** → confirm. | Draft auto-saves and forwards to **Cost Center Signatory (`etorres`)**; timeline advances to **Stage 8**. |
| **FIN-03** | Cost Center ORAS/BURAS Approval → DV | As `etorres`, approve the **ORAS / BURAS** request → switch to **Accounting (`jdelacruz`)**. | New DV appears automatically under **Disbursement Vouchers → Ready for Review**; timeline advances to **Stage 9**. |
| **FIN-04** | Official DV (Appendix 32) & Forward | As `jdelacruz`, click **Official DV Form (Appendix 32)** → verify balanced Debit = Credit, `JEANLY V. PABERECIO, CPA` (Box C), `DR. ELNOR C. ROA` (Box D) → click **Mark as Checked** → **Forward to Accountant**. | Validation passes; DV advances to **Stage 10 (Accountant)**; Accountant receives notification. |
| **FIN-05** | Accountant Certification | As **Accountant (`accountant.demo`)**, open **DV Review** → inspect Official DV → click **Approve DV**. | DV advances to **Stage 11 (Chancellor)** with `receivedByChancellorAt` recorded. |
| **FIN-06** | Chancellor Final Approval & Bundle | As **Office of the Chancellor (`tnavarro`)**, open **DV Review** → click **Approve DV**. | Downstream release bundle is auto-generated; payroll appears in **Cashier → Payroll Release** as `Ready for Release` (**Stage 12**). |
| **FIN-07** | Missing Bank Accounts Exclusion | As **Cashier (`caquino`)**, open **Missing Bank Accounts** and check a batch containing an employee without a bank account. | Employee is listed as excluded; LandBank credit total equals only bank-eligible employees. |
| **FIN-08** | LandBank CSV & TXT (FINDES) Export | In **Payroll Release → Mark as Released**, click **Download LandBank CSV** and **Download LandBank TXT (FINDES)**. | Both files download with valid header, employee rows, account references, exact net amounts, and matching control totals. |
| **FIN-09** | Official LDDAP-ADA & Payroll Form Print | Click **Preview / Print Official ADA** in Release modal, and **Preview** in **Generated Documents** (`MSUN-PAY-____-2026-REV000`). | Both forms render cleanly on white paper sheets with official MSU–Naawan signatories and totals. |
| **FIN-10** | LandBank Reference Validation & Release | Clear the **ADA / LandBank Batch Ref No.** and click **Confirm Release** (verify blocked); enter valid ref, check acknowledgments, and click **Confirm Release & Publish Payslips**. | Payroll transitions to `Released`; documents lock; audit event recorded; Employee payslip published. |

---

## Module 7 — Cross-Cutting: Payslips, Notifications, Audit & UI *(Kanban #72–#74)*

| ID | Feature | Test Steps | Expected Result |
|---|---|---|---|
| **XC-01** | Employee Payslip & Notification | After **FIN-10**, switch to `msantos` → check **Notifications** and **My Payslips**. | Unread `"Payroll Released — Payslip Available"` notice appears; payslip displays accurate earnings/deductions/net, 12/12 timeline, and prints cleanly. |
| **XC-02** | Audit Trail Verification | As `rbautista`, open **Audit Logs** (and query `GET /api/audit`). | Key actions (logins, user creation, approvals, releases) record actor, action, target, and timestamp. |
| **XC-03** | Light & Dark Mode Parity | Toggle Dark/Light mode on Dashboards, Forms, Modals, and Official Form Previews. | All inputs, buttons, badges, and text maintain high contrast; Official Forms remain crisp white paper sheets. |
| **XC-04** | Fluid Sidebar Collapse | Close and re-open the sidebar menu on desktop (≥1280px) in both `RolePortal` and `AdminPortal`. | Main workspace smoothly expands (`max-w-6xl` → `max-w-[96rem]`); header breadcrumb displays `{Role} / {Current Page}`. |
| **XC-05** | Clean Build & Automated Formula Test | Run `npm --prefix frontend run build`, `npm --prefix backend run build`, and `npm --prefix backend run test:smoke`. | All builds and smoke/formula checks exit with code `0`. |

---

## Bug Card Template *(for Kanban #72)*

When a test case fails, log one Kanban card in **Ready** with label `bug`:

```markdown
**Test Case ID:** e.g. FIN-08
**Module / Role:** Cashier — Payroll Release
**Environment:** Local (Chrome / Dark Mode)
**Steps to Reproduce:**
1. ...
2. ...
**Expected Result:** ...
**Actual Result:** ...
**Screenshot / Console Error:** (attach)
```
