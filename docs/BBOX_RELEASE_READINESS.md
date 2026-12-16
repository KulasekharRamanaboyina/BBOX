# 5M BBOX Release Readiness

- **Overall Status**: **NOT READY FOR PRODUCTION**
- **Passed**: TypeScript, ESLint, 29/29 unit tests, Playwright two-user login/logout & desktop/mobile responsive E2E.
- **Remaining Blockers**:
  1. Complete `bboxStore` → `BBoxRepository` workspace state migration in `app/page.tsx`.
  2. Configure VAPID keys and push `20261129000004_push_subscriptions.sql` + `20261129000003_search_indexes.sql`.
  3. Deploy protected Vercel preview and run physical-device push/vibration & two-user realtime messaging acceptance tests.
