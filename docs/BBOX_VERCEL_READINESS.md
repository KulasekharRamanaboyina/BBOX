# 5M BBOX Vercel Pilot Readiness

## Completed
- `NEXT_PUBLIC_BYPASS_AUTH=false` in `.env.local`.
- Self-unregistering `public/sw.js` + dev-mode SW unregistration in `components/PwaRegister.tsx` (prevents stale chunk hydration errors).
- Sign Out button in `components/Header.tsx` calling `supabase.auth.signOut()`, clearing `localStorage`/`sessionStorage`, and redirecting to `/login`.
- Removed `RLS ENFORCED` / `v2.0 BKC-HQ` debug footer from `components/LeftRail.tsx`.

## Remaining Blockers Before Vercel Production Promotion
1. Install `eslint` (`npm install --save-dev eslint`) and verify `npm run lint` + `npm run build`.
2. Push `supabase/migrations/20261129000003_search_indexes.sql` to `rnafqlurijrjwghontrl`.
3. Configure Vercel environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) and add the Vercel preview URL to Supabase Auth Redirect URLs.
4. Run two-user Playwright E2E tests against the Vercel preview deployment.
