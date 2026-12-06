# MakiFlow Architecture

> **Pattern:** Modular Monolith with Layered Architecture (Next.js App Router)

---

## 1. System Layers

```text
Presentation (src/app, src/components, src/hooks)
  ↓
Controller / API (src/app/api/** — Zod validation + Auth/Admin guards)
  ↓
Service Layer (src/services/*.service.ts — Business logic, Kie adapter, R2 lifecycle)
  ↓
Repository Layer (src/repositories/*.repository.ts — Supabase PostgreSQL queries)
  ↓
Infrastructure (src/lib/ — Supabase SSR/Admin, R2 S3Client, Kie.ai REST client)
```

- **Presentation:** Never contains business rules or direct secret usage. Uses browser Canvas (`useFrameExtractor.ts`) for last-frame grabs and Web Audio/HTML5 metadata (`useAudioMetadata.ts`) for `.mp3` VO duration reading.
- **API Routes:** Thin route handlers returning `{ success, message, data }` (with `pagination` where applicable) and strict HTTP status codes.
- **Services:**
  - `project.service.ts` — Project CRUD, soft-delete, cover thumbnail URL resolution.
  - `storage.service.ts` — Direct-to-R2 presigned upload generation, `generations/` ↔ `pinned/` ↔ `trash/` prefix moves, and 60d/7d expiry tracking.
  - `kie-adapter.service.ts` — Translates unified Flow slots into model-specific Kie.ai `createTask` inputs (`google/gemini-omni-flash-1-2`, `google/gemini-omni-flash-1-1`, `veo3_fast`, `kling`, `seedance`, `nano-banana-2`, `flux-2`, `sora-2`, `kling/ai-avatar-v2-pro`, etc.) and parses webhook/`recordInfo` outputs.
  - `generation.service.ts` — Validates VO duration & model capabilities, bridges R2 inputs to Kie temp storage, submits jobs, ingests finished media into R2 `generations/`, and handles 7-day Bin/Restore/Delete.
  - `admin.service.ts` — Team invites, model registry CRUD, credit usage & failed job aggregation.

---

## 2. Database Schema

- `profiles` — Extends `auth.users` (`role`: `admin` | `editor`, `is_active`)
- `projects` — Flow workspace boards (`client_tag`, `cover_asset_id`, `last_activity_at`, `deleted_at`)
- `ai_models` — Capability-driven model registry (`kie_model_id`, frame/ingredient/VO flags, `allowed_aspect_ratios`, `allowed_durations`, `default_params`)
- `media_assets` — R2 object metadata (`r2_key`, `storage_prefix`: `generations` | `pinned` | `trash`, `asset_type`, `source_type`, `duration_seconds`, `is_pinned`, `expires_at`, `is_expired`)
- `generations` — Persistent prompt/job history (`mode`, `prompt`, `params`, input/output `media_assets` FKs, `kie_task_id`, `status`, `credits_used`, `error_message`, `deleted_at`, `purge_after`)
- `generation_ingredients` — Join table linking multi-reference ingredient assets to generations

---

## 3. Storage Prefix Lifecycle (Cloudflare R2)

| Prefix | Retention | Purpose |
|---|---|---|
| `generations/{project_id}/{uuid}.{ext}` | **60 days** (R2 Lifecycle) | AI-generated images/videos and extracted frames |
| `pinned/{project_id}/{uuid}.{ext}` | **Permanent** | Uploaded Ingredients, `.mp3` VOs, and Pinned outputs |
| `trash/{project_id}/{uuid}.{ext}` | **7 days** (R2 Lifecycle) | Soft-deleted shots moved to the Flow Bin |

When a 60-day object expires in R2, the `generations` metadata row remains intact so editors can view prompt/model history and click **Re-run with same settings**.
