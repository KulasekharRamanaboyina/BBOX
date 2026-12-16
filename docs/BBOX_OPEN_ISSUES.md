# 5M BBOX Open Issues & Blockers

1. **Live Supabase Auth & Multi-User E2E (BLOCKED)**:
   - `NEXT_PUBLIC_BYPASS_AUTH=true` is currently enabled in `.env.local` for local preview.
   - `SUPABASE_SERVICE_ROLE_KEY` is still a placeholder in `.env.local`.
   - **Resolution**: Set `SUPABASE_SERVICE_ROLE_KEY`, apply `supabase/schema.sql`, `supabase/storage.sql`, and `supabase/migrations/20261129_whatsapp_messaging.sql`, create two employee accounts in Supabase Auth, set `NEXT_PUBLIC_BYPASS_AUTH=false`, and run Playwright E2E.
2. **Legacy Storage Test (`tests/phase1-storage-remote.test.ts`)**:
   - Targets the retired simulated Google Drive provider. Should be retired or updated to mock `SupabaseStorageProvider`.
3. **ESLint Config**:
   - `npm run lint` prompts interactively because `.eslintrc.json` is not yet initialized.
