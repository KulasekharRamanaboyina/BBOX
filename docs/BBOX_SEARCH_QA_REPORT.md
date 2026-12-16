# 5M BBOX Search QA Report

## Root Cause of `priya` Returning Zero Results
- `Priya Sharma` appeared as the **sender** (`msg.sender.full_name`) of a message in `FY26-27 Bandra Studio Expansion & GPU Render Farm Capex Approval`, not in `topic.title` or `msg.content`.
- `UniversalSearchModal.tsx` and `MiddleInbox.tsx` previously matched only `topic.title` and `msg.content`.

## Fixes Applied
- Updated `components/Modals/UniversalSearchModal.tsx` to also match `msg.sender?.full_name` in local/workspace search and query live Supabase via `searchWorkspaceWithClient` (`lib/data/bbox-repository.ts`).
- Updated `components/MiddleInbox.tsx` to match `m.sender?.full_name` across topic messages.
- Added `supabase/migrations/20261129000003_search_indexes.sql` with GIN full-text search indexes.

## Test Results
- `npx tsc --noEmit`: **PASS** (0 errors).
- `npx vitest run` (Phases 1–7): **PASS** (29/29 tests).
- Live multi-user Supabase search E2E: **BLOCKED** (requires two live authenticated employee accounts in `rnafqlurijrjwghontrl`).
