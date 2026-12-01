# Schoolhouse · School ERP

A React/TypeScript school workspace backed by Firebase Authentication and Firestore. Each account belongs to one school. All 13 requested roles have a permission-filtered workspace. See [implementation status](STATUS.md) before a school pilot.

## Run locally

Use Node 22.12+ and Java 21. Run `npm ci`, copy `.env.example` to `.env.local`, then run `npm run emulators` and `npm run dev` in separate terminals. Open the localhost URL printed by Vite. The demo project ID cannot access production data. The emulator starts empty. Configure the initial user as described below. Emulator data is ephemeral unless you use the Firebase CLI import/export options.

## Provision the first administrator

1. In the Auth emulator UI (or Authentication in the Firebase console), create an email/password account. Copy its UID.
2. In Firestore create the document `users/<UID>` with the fields in this example. The document ID must exactly match the Authentication UID.
3. Sign in to the web app. For subsequent users, create the Auth account first, verify the person's identity and school affiliation, and grant only their authorized role and verified class/student links. For families, confirm guardianship through school records. The web client cannot self-enroll. Access to the Firebase console itself is a trusted operator privilege.

```json
{"schoolId":"greenfield","role":"School Admin","name":"School administrator","active":true,"classes":[],"students":[]}
```

School IDs and roster IDs must be stable and slash-free. Account class and student scope lists support up to 30 identifiers each. Use the same student and class identifiers on all related records. Set active to false to revoke school access. A new Auth account alone has no school access.

## Spark deployment

Create a Firebase project on Spark. Enable **Email/Password** in Authentication and create one default Firestore Standard database in production mode. Register a Firebase Web app. Set the four public web configuration variables in .env.local, set VITE_USE_EMULATORS=false, and build. Never put service account keys or private tokens in Vite variables. Optional App Check uses a reCAPTCHA v3 public site key in VITE_APP_CHECK_SITE_KEY. Configure authorized domains and register the provider in Firebase first. Inspect metrics before enforcing it.

```sh
npm run build
npx firebase login
npx firebase deploy --only firestore:rules,firestore:indexes,hosting --project YOUR_SPARK_PROJECT_ID
```

This uses classic static Hosting. The repository does not deploy automatically. Firebase's default email handler handles reset links. No card, paid API, messaging provider or privileged browser credential is needed.

## Access and consistency

- Rules enforce active membership and school partitioning at /schools/{schoolId}. Console-provisioned families see only their verified student IDs and assigned class feeds. Teachers can maintain assigned-class academic registers. Principals and school administrators are trusted school leaders. Librarians, accountants, transport managers, wardens and receptionists have dedicated registers.
- src/catalog.mjs declares register fields and access scopes. Run node scripts/rules.mjs after changing the catalog and commit both the generator and firestore.rules. Rule tests run against an isolated demo database.
- Register edits use transactions with revision checks. Each requires an immutable audit document in the same commit. Payments use integer paise, immutable school-wide receipt references, and an atomic invoice balance update. Record a payment only after manually reconciling it. Receipts can be printed or saved as PDF through the browser.
- Notices live once per audience, with separate read markers per user. The dropdown counts unread notices across personal, school, role and class feeds. The center opens one paginated feed at a time. Signed-in members can mark a notice read or unread.
- Pagination requests at most 21 register documents or 16 notifications per page. Dashboard counts and fee reports use server aggregations. The app uses short-lived in-memory query caching. Only the current membership document has a continuous listener. Most views refresh on navigation after cache expiry or on writes.

## Resource planning

Firestore's free quota currently includes 1 GiB stored, 50,000 reads/day, 20,000 writes/day and 20,000 deletes/day for one database. Classic Hosting has 10 GB storage and 360 MB/day transfer on Spark. Authentication password-reset emails are limited to 150/day. Check Firestore Usage, Authentication usage and Hosting storage/transfer in the Firebase console during a pilot. Rules lookups, aggregate index scans and retries also consume quota. Inbox counts require two aggregate queries per authorized feed. Each register mutation writes a record and an audit event. Freeze new imports or reduce usage before exhausting a quota. Quota exhaustion can interrupt service.

Sources: [Firebase pricing](https://firebase.google.com/pricing), [Firestore quotas](https://firebase.google.com/docs/firestore/quotas), [Authentication limits](https://firebase.google.com/docs/auth/limits), [Storage billing requirements](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024).

Cloud Storage now requires Blaze. Keep photographs and originals in the school's existing records system, and store a physical file reference in the document register. Generate printable documents on demand. Background automation, managed payroll execution, external payment verification and AI processing have no backend in this application. Payroll entries represent manually authorized amounts. No billing has to be enabled.

## Verification

Run npm test, npm run test:rules, and npm run build. The emulator tests cover school and family access, disabled accounts, privilege changes, teacher scoping, audit coupling, fee posting, immutable receipts, feed isolation and read markers.
