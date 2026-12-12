# 5MC BBOX — 5M Collective
### Enterprise-Grade Official Team Communication, Decisions & Document Management

**5MC BBOX** is the secure, official communication and decision management platform built for **5M Collective**. It combines the agility of workplace messaging and audio voice notes with email-style subject threading, multi-step executive approval chains, corporate document versioning, and Progressive Web App (PWA) cross-platform installation.

---

## 1. Quick Start Guide for Team Members

### Prerequisites
- [Node.js](https://nodejs.org/) v18.17+ or v20+
- npm (comes bundled with Node.js)

### Running Locally
```bash
# 1. Install dependencies
npm install

# 2. Run all unit and security governance tests (31 tests)
npm test

# 3. Start the application
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your web browser.

---

## 2. Installing the 5MC BBOX PWA (Mobile & Desktop)

No App Store or Google Play downloads required. 5MC BBOX installs directly from your browser:

- **On iPhone / iPad (Safari)**:
  1. Open the application link in Safari.
  2. Tap the **Share** button (box with an arrow pointing up).
  3. Tap **"Add to Home Screen"** → Tap **"Add"**.
- **On Android (Chrome / Edge)**:
  1. Open the app link in Chrome.
  2. Tap the install banner: **"Install 5MC BBOX"** (or tap the 3 dots menu → **"Install App"**).
- **On Mac & Windows (Chrome / Edge)**:
  1. Click the **Install** icon in the browser address bar.
  2. The app opens in an isolated desktop window and pins to your Dock / Taskbar.

---

## 3. Core Tech Stack & Architecture

- **Frontend**: Next.js 14 (App Router) & React 18, TypeScript (strict mode)
- **Styling**: Tailwind CSS (5M Collective executive palette: Warm Amber Gold `#E5A93C` & Midnight Navy `#070B14`, `#0F172A`, `#1E293B`)
- **Icons**: Lucide Icons
- **Backend / Database**: PostgreSQL schema with Row-Level Security (RLS) on all 22 tables (`supabase/schema.sql`)
- **Document & Attachment Storage**:
  - Google Drive Company Vault integration (`5mcollectivehyd@gmail.com`)
  - Provider abstraction (`lib/storage/google-drive-provider.ts`)
  - Dual redundancy backup architecture
- **Validation**: Zod schema validation (`lib/validations.ts`)
- **Testing**: Vitest automated test suite with 31 passing tests (`tests/`)

---

## 4. 4-Role Governance & Permission Matrix

| Capability / Action | CEO | HOD | HR | MEMBER | Enforcement Layer |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Create Groups / Workspaces** | Allowed | Allowed | Restricted | Disallowed | RLS `INSERT` on `groups` + backend check |
| **Invite New Team Members** | Allowed | Allowed | Disallowed | Disallowed | Store governance + audit event logging |
| **Upload Profile Pictures** | Allowed | Allowed | Allowed | Allowed | Direct upload & avatar update |
| **Group Conversation & Files Access** | Full Oversight | Member Groups | **Only Joined Groups** (Strict No-Snooping) | Member Groups | RLS `SELECT` on `topics`, `messages`, `attachments` |
| **Message Deletion / Redaction** | Soft-Delete + Audit | Soft-Delete + Audit | Scoped to HR groups | **ZERO Delete Power** (Immutable) | Postgres Trigger `trg_enforce_message_soft_delete` |
| **Initiate Employee Offboarding** | Direct Execution | Request to CEO | Request to CEO | Disallowed | RLS `INSERT` on `employee_lifecycle_requests` |
| **Finalize Employee Removal** | **Verified Approval** | Disallowed | Disallowed | Disallowed | Postgres Trigger `trg_verify_ceo_offboarding` |
| **Audit Trail Inspection** | Full Org Logs | Dept Logs | Access Event Logs | Disallowed | RLS `SELECT` on `audit_events` |

---

## 5. Enterprise Verification Suite

Run all automated test suites:
```bash
npx vitest run
```

### Coverage (31 Passing Tests Across 7 Suites):
- `tests/phase1-security.test.ts` (6 tests): Group provisioning, message immutability, HR lateral isolation, CEO offboarding approval.
- `tests/phase1-storage-remote.test.ts` (5 tests): Google Drive storage abstraction, dual-drive redundancy, and timezone handling.
- `tests/phase2-workspace.test.ts` (4 tests): Workspace filtering, topic creation, voice note streaming, soft-delete audit trail.
- `tests/phase3-workflows.test.ts` (4 tests): Configurable approval authority, decision ratification, task assignments, notification engine.
- `tests/phase4-admin.test.ts` (4 tests): Executive operational KPIs, audit payload inspection, document versioning v1/v2, statutory retention rules.
- `tests/phase5-acceptance.test.ts` (5 tests): Primary acceptance lifecycle test, HR penetration attack rejection, member delete attack rejection, CEO approval enforcement.
- `tests/phase6-profile-invite.test.ts` (3 tests): Profile picture upload, CEO/HOD employee onboarding, and post-invite photo updating.

---

## 6. Cloud Deployment Pipeline

To push changes to GitHub and migrate your Supabase database:
```bash
./scripts/deploy-5mc.sh
```

---
*© 2026 5M Collective. All rights reserved.*
