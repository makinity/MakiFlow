# Changelog

All notable changes to **MakiFlow** are documented in this file.

## [0.1.0] - 2026-12-06

### Added
- **Phase 1 — Foundation & Infrastructure:** Next.js 16.5 App Router + TypeScript + Tailwind CSS v4 scaffold, Supabase SSR/Admin clients, Cloudflare R2 S3 client, Kie.ai REST client, invite-only Auth (`/login`, `/invite`), `src/proxy.ts` guard, `/api/health`, and SQL migrations `0001`–`0004`.
- **Phase 2 — Visual Project Hub & R2 Pipeline:** 3-column Flow thumbnail project dashboard (`/`), search/client-tag/sort controls, inline rename, soft-delete, floating `+ New project` pill, direct-to-R2 presigned uploads, and Ingredients & `.mp3` VO Bin with browser duration/dimension extraction.
- **Phase 3 — Flow Studio & Kie.ai Engine:** Capability-driven Floating Bottom Prompt Bar (`Create Image`, `Frames to Video`, `Ingredients`, `VO / Lip Sync`), Kie.ai adapter supporting Nano Banana 2/Pro, Imagen 4, Seedream v4, FLUX.2, GPT Image 1, Gemini Omni 1.1 & 1.2 Flash (3s–15s), Veo 3/3.1, Kling 3.0, Seedance 2.5, Sora 2, Wan 3.0, Hailuo 2.3, Kling AI Avatar 2.0, Kling Lipsync, and InfiniteTalk; async webhook + local polling sync, Supabase Realtime updates, live `%` generation cards, 1-click `+ Add to prompt` / `Image to Video` / `Grab Last Frame` / `Sync VO` / `Reuse` / `X` Clear, ratio-matched masonry cards, and 7-day R2 `trash/` Bin (`0005`–`0008`).
- **Phase 4 — Admin Panel & Export:** `/admin` usage & failed job dashboard, `/admin/models` dynamic model manager, `/admin/users` editor invite manager, and numbered `Export ZIP` batch clip export for CapCut.
- **Brand Design System:** Ported portfolio midnight-navy & cobalt-blue Dark/Light palette, `Inter` typography, floating glass pill navigation, and interactive `DotCanvas` background.
