# 5M BBOX Repository Reuse Report

| Repository | License | Stack & Compatibility | Decision | Reusable Functionality | Security & Integration Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `ealush/emoji-picker-react` | MIT | React 16.8+ | **Skip (Built-in Equivalent)** | Searchable emoji picker UI | Built a zero-dependency Warm Editorial `EmojiStickerPicker` (`components/EmojiStickerPicker.tsx`) to avoid external CDN sprite requests and bundle bloat in a private enterprise app. |
| `vincenzo-afk/CHAT` | Open Source | React, Express, MySQL, Drizzle, Socket.io | **Skip** | WhatsApp-style UI patterns | Incompatible backend stack (MySQL + Socket.io vs. 5M BBOX Supabase PostgreSQL + Realtime). |
| `MrBartusek/gif-picker-react` | MIT | React | **Skip** | GIF picker | Optional; skipped to avoid unrestricted external GIF providers and third-party tracking. |
| `arseneHuot/openhive` | MIT | Next.js, TypeScript, Tailwind, Supabase | **Adopt Patterns** | Supabase Realtime Postgres Changes subscription pattern | Adopted `useTopicRealtime` (`lib/realtime/useTopicRealtime.ts`) for topic-scoped message/decision/status sync. |
