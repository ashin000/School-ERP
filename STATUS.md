# Implementation status

The application is suitable for emulator evaluation. Register support means a user can create and edit structured records, view a bounded page, find by exact name, inspect details and print. A register alone does not implement every workflow in the specification.

| Area | Implemented | Outstanding |
| --- | --- | --- |
| Foundation | React, Vite, TypeScript, Tailwind, Firebase Auth, Firestore rules, email reset, session-scoped login, school membership, account password change | Multi-role accounts, session administration |
| Dashboards | Role-specific live counts, workspace links, notice counts, aggregate fee balances | Full academic and financial time-series dashboards |
| Admissions & academics | Student records, enquiry status, class/section directory, subject and syllabus fields | Bulk promotion, admissions-to-enrolment workflow |
| Attendance & timetable | Individual student/staff registers, corrections and timetables | Bulk attendance, absence alerts, monthly reports |
| Management | Staff directory, leave, manual payroll, printed salary breakdown, reviews, recruitment, departments, policies and meetings | Configurable approval workflows, leave balances, automated payroll |
| Finance | Fee assignments, partial payments, manual reconciliation, transaction history, printable receipts, totals, outstanding balances, expense and budget registers | Refund ledger, waivers, bulk fee assignment, daily/monthly reports |
| Learning & family | Class homework, submissions, feedback, results with percentage, scoped family views and calendar | Consolidated report cards, ranking, multi-step mark approval |
| Communication | Audience feeds, categories, paging, dropdown, badge counts, individual read state | Background event-triggered messages |
| Operations | Library copies and circulation, vehicle and room registers, allocations, visitor records, inventory and certificates | Automated stock movements, overdue calculations and capacity enforcement |
| Search & audit | Exact-name query per selected authorized register; immutable audit events | Cross-register ranked search and audit export |
| Deployment | Spark Hosting configuration and emulator tests | Live deployment and school acceptance testing |
