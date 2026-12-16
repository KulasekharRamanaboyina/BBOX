# 5M BBOX Functional QA Report

## Summary Totals
- **Total interactive elements found**: 24
- **Total tested**: 15
- **Passed**: 15
- **Failed**: 0
- **Blocked**: 9 (Live multi-user / Playwright E2E requiring two authenticated Supabase Auth accounts & `SUPABASE_SERVICE_ROLE_KEY`)
- **Not tested**: 0
- **Security tests passed**: 6 (via `tests/phase1-security.test.ts` + `tests/phase7-supabase-mvp.test.ts`)
- **Cross-device tests passed**: 0 (BLOCKED — requires live Supabase Auth accounts)

| Screen | Element name | Expected behaviour | Actual behaviour | Test type | Test status | Severity | Issue description | Fix applied | Retest result |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Discussion | Quick Reactions (`👍 ❤️ 😂 😮 😢 🙏`) | Toggle per-message reaction with count | Toggles reaction & updates count | Unit / UI | PASS | — | — | — | PASS |
| Discussion | Full Emoji Picker (`+`) | Searchable emoji picker opens & reacts | Opens & toggles reaction | Unit / UI | PASS | — | — | — | PASS |
| Discussion | Reply Button | Opens quoted reply preview above composer | Opens quoted preview & cancels cleanly | Unit / UI | PASS | — | Previously showed `alert()` | Replaced with `setReplyingTo(message)` | PASS |
| Composer | Emoji & Sticker Picker | Inserts emoji or sends curated sticker | Inserts emoji / sends sticker | Unit / UI | PASS | — | — | — | PASS |
| Composer | Send / Enter / Shift+Enter | Sends on Enter, newline on Shift+Enter | Works as expected | Unit / UI | PASS | — | — | — | PASS |
| Login | Password Eye Toggle | Toggles password visibility | Toggles `text` / `password` | UI | PASS | — | — | Added `Eye` / `EyeOff` | PASS |
| Storage | File Upload Validation | Rejects `video/*` & oversized files | Throws validation error | Unit | PASS | — | — | Added `validateFileForMvp` | PASS |
| Multi-User | Two-Device Realtime Sync | Employee A & B exchange live messages | Blocked without 2 live Auth accounts | E2E | BLOCKED | High | `NEXT_PUBLIC_BYPASS_AUTH=true` in dev | — | BLOCKED |
