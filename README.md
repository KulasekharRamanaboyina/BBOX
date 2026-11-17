# BBOX 2.0 — Business Box
### Enterprise-Grade Official Team Communication, Decisions & Document Management

BBOX is a secure, official communication workspace designed for modern enterprises. It unites the speed of messaging and voice notes with email-style subject threading, structured multi-step approval workflows, and centralized document sharing.

---

## 1. Core Architecture & Tech Stack

- **Framework**: Next.js 14 (App Router) & React 18
- **Language**: TypeScript (Strict typing across all entities and governance states)
- **Styling**: Tailwind CSS (Linear / Slack / Superhuman inspired high-contrast executive aesthetic)
- **Icons**: Lucide Icons
- **Database & RLS**: PostgreSQL with Row-Level Security (RLS) on all 22 tables (`supabase/schema.sql`)
- **Storage**: Private storage buckets with MIME type & size enforcement (`supabase/storage.sql`)
- **Validation**: Zod schema validation (`lib/validations.ts`)
- **Testing**: Vitest automated test suite with 23 passing tests (`tests/`)

---

## 2. 4-Role Governance & Permission Matrix

| Capability / Action | CEO | HOD | HR | MEMBER | Enforcement Layer |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Create Groups / Workspaces** | Allowed | Allowed | Restricted | Disallowed | RLS `INSERT` on `groups` + backend check |
| **Group Conversation & Files Access** | Full Oversight | Member Groups | **Only Joined Groups** (Strict No-Snooping) | Member Groups | RLS `SELECT` on `topics`, `messages`, `attachments` |
| **Message Deletion / Redaction** | Soft-Delete + Audit | Soft-Delete + Audit | Scoped to HR groups | **ZERO Delete Power** (Immutable) | Postgres Trigger `trg_enforce_message_soft_delete` |
| **Initiate Employee Offboarding** | Direct Execution | Request to CEO | Request to CEO | Disallowed | RLS `INSERT` on `employee_lifecycle_requests` |
| **Finalize Employee Removal** | **Verified Approval** | Disallowed | Disallowed | Disallowed | Postgres Trigger `trg_verify_ceo_offboarding` |
| **Audit Trail Inspection** | Full Org Logs | Dept Logs | Access Event Logs | Disallowed | RLS `SELECT` on `audit_events` |

### Critical Security Boundaries
1. **HR Lateral Privilege Isolation**: HR accounts have directory and onboarding administrative powers, but **zero implicit access** to private departmental conversations (`#Executive-Ops`, `#Finance-Accounts`, `#Production-VFX`) unless explicitly invited as an active participant.
2. **Verified CEO Approval for Removal**: HR and HOD can submit employee offboarding requests, but target profiles remain `pending_ceo_approval` until verified and signed off by the CEO.
3. **Immutable Audit Trail for Staff**: Regular members have 0% delete power. Once a message or document is published, it cannot be deleted by staff. Only CEO/HOD can soft-delete with a mandatory audit reason, rendering an immutable audit marker.

---

## 3. 3-Column Workspace Layout

1. **Left Rail (Groups & Executive Tools)**:
   - Header with "+ Create Group" button (visible to CEO & HOD).
   - List of official channels: `#Executive-Ops`, `#Finance-Accounts`, `#Production-VFX`, `#Tech-Core`, `#HR-Internal`, `#Vendors`.
   - Smart Views:
     * *All Official Topics*
     * *Action Required / Pending Approval*
     * *Approval Centre* (Multi-step approval chain)
     * *My Actions* (Personal assigned tasks)
     * *Shared Files & Media* (Aggregated documents library)
     * *Team Directory* (Live status & device dialler phone links)
     * *CEO Governance Approvals* (Pending employee removals queue)
     * *Executive Dashboard* (C-suite KPIs & operational overview)
     * *Audit & Activity Trail* (Append-only immutable event log)
     * *File Library & Versions* (v1, v2 revision history)
     * *Org Settings & Retention* (Indian compliance mandates).

2. **Middle Column (Gmail-Style Subject Inbox)**:
   - Conversations displayed strictly as subject-titled Topic Cards.
   - Status badges (`Open`, `Pending Approval`, `Resolved`) and Priority tags (`Urgent`, `High`, `Normal`).
   - Attachment indicators (Voice note waveforms, document count, image thumbnails).
   - Real-time search filter by subject line and status.
   - "+ New Topic" button requiring a clear Subject Title and channel.

3. **Right Column (Discussion & File Hub)**:
   - Topic header with Status selector dropdown and "AI Executive Briefing" button.
   - Real-time message stream with rich markdown, inline image previews (with lightbox zoom), downloadable document cards (PDF, XLSX, DOCX), and audio voice note players with waveform bars and variable playback speed (`1x`, `1.5x`, `2x`).
   - Contextual message action menu: Members see Pin, Copy, Reply; CEO/HOD also see "Archive (Audit Log)" with mandatory reason.
   - Bottom message composer with drag-and-drop attachment simulation and interactive one-click Voice Note recorder.

---

## 4. Realistic Indian Enterprise Personas

- **Company**: *Apex Horizon Technologies Pvt Ltd* (Bandra-Kurla Complex, Mumbai)
- **CEO**: Rajesh Singhania (`CEO`) — Founder & Chief Executive Officer
- **HOD Product/Tech**: Priya Sharma (`HOD`) — VP & Head of Engineering & Product (Bengaluru)
- **HOD Finance/Legal**: Rohan Verma (`HOD`) — Head of Finance, Tax & Legal Compliance (Mumbai)
- **HR Lead**: Sunita Nair (`HR`) — Head of People Operations & HR Compliance (Mumbai)
- **VFX Lead**: Vikram Malhotra (`MEMBER`) — Principal VFX & CGI Artist (Mumbai)
- **Operations Associate**: Ananya Roy (`MEMBER`) — Senior Operations Associate (Gurgaon)
- **Frontend Lead**: Deepak Joshi (`MEMBER`) — Lead UI/UX Frontend Engineer (Bengaluru)

---

## 5. Verification & Test Execution

Run the automated test suite across all 5 phases:

```bash
npx vitest run
```

### Test Suite Coverage (23 Tests, 100% Pass Rate):
- `tests/phase1-security.test.ts` (6 tests): Group provisioning, message immutability, HR lateral isolation, CEO offboarding approval.
- `tests/phase2-workspace.test.ts` (4 tests): Workspace filtering, topic creation, voice note streaming, soft-delete audit trail.
- `tests/phase3-workflows.test.ts` (4 tests): Configurable approval authority, decision ratification, task assignments, notification engine.
- `tests/phase4-admin.test.ts` (4 tests): Executive operational KPIs, audit payload inspection, document versioning v1/v2, Indian statutory retention rules.
- `tests/phase5-acceptance.test.ts` (5 tests): Primary acceptance lifecycle test, HR penetration attack rejection, member delete attack rejection, CEO approval enforcement.

---

## 6. Build & Development Commands

```bash
# Install dependencies
npm install

# Run Vitest test suite
npm run test

# Run Next.js production build
npm run build

# Start local Next.js development server
npm run dev
```
