# 5M BBOX Push Notification & Vibration QA

- **Database Migration**: `supabase/migrations/20261129000004_push_subscriptions.sql` (`push_subscriptions`, `notification_preferences` with RLS `user_id = auth.uid()`).
- **Service Worker**: `public/sw.js` handles `push` and `notificationclick` without caching `/_next/static/*` or confidential messages.
- **Vibration**: `lib/notifications/vibration.ts` (`triggerBboxVibration`) uses `navigator.vibrate` capability detection.
- **Physical Device Tests (Android Chrome / iPhone Safari)**: **NOT TESTED** (requires physical devices + VAPID keys + Vercel HTTPS preview).
