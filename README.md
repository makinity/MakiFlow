# MakiFlow

> Google Flow–inspired AI image, video, and `.mp3` voiceover lip-sync studio powered by **Next.js (App Router)**, **Supabase**, **Cloudflare R2**, and the **Kie.ai API**.

---

## Key Features

- **Flow-Style Visual Project Hub (`/`):** 3-column visual project cover cards, `Last modified` / `Newest` / `Alphabetical` sorting, client tag search, inline rename, soft-delete, and floating `+ New project` pill.
- **Capability-Driven Floating Prompt Bar:** Switches seamlessly between `Create Image`, `Frames to Video`, `Ingredients`, and `VO / Lip Sync`. Morphs frame slots, `.mp3` VO slots, aspect ratios, durations (`3s`–`30s` / VO auto-matched), and resolutions (`1K`/`2K`/`4K`, `360p`–`4k`) to match the selected Kie.ai model.
- **1-Click Flow Chaining:** `+ Add to prompt`, `Image to Video`, `End Frame`, `Grab Last Frame` (browser Canvas), `Sync VO`, `Reuse`, drag-and-drop onto prompt slots, and live `%` generation progress.
- **Cloudflare R2 Lifecycle Storage (\$0 Egress):**
  - `generations/` → **60-day auto-delete**
  - `pinned/` → **Permanent** (Ingredients, `.mp3` VOs, and pinned outputs)
  - `trash/` → **7-day auto-delete** (Bin with Restore & Delete Forever)
- **CapCut Batch Export (`Export ZIP`):** Downloads all active project shots numbered in order via `JSZip`.
- **Admin Console (`/admin`):** Studio credit & error logs, dynamic Kie.ai model registry (`/admin/models`), and invite-only team editor management (`/admin/users`).
- **Dark & Light Mode + Interactive Dot Canvas:** Built with Inter typography, midnight-navy/cobalt branding, and responsive glass UI.

---

## Tech Stack

- **Framework:** Next.js `16.5` (App Router, TypeScript, Turbopack)
- **Styling:** Tailwind CSS v4
- **Database, Auth & Realtime:** Supabase (PostgreSQL, Row Level Security, Auth Invites, Realtime)
- **Media Storage:** Cloudflare R2 (`@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`)
- **AI Gateway:** Kie.ai REST API (`api.kie.ai`)
- **Validation & Export:** Zod, JSZip, Lucide Icons

---

## Local Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local` and fill in your credentials:
- **Supabase:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Publishable key), `SUPABASE_SERVICE_ROLE_KEY` (Secret key)
- **Cloudflare R2:** `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`
- **Kie.ai:** `KIE_API_KEY`, `KIE_WEBHOOK_SECRET`
- **App URL:** `NEXT_PUBLIC_APP_URL=http://localhost:3000` (set to your `https://...` domain in production so Kie.ai webhooks fire automatically)

### 3. Run Supabase SQL Migrations (in order)
Execute the SQL scripts in `supabase/migrations/` inside your Supabase **SQL Editor**:
1. `0001_initial_schema.sql`
2. `0002_rls_policies.sql`
3. `0003_seed_ai_models.sql`
4. `0004_grants.sql`
5. `0005_add_gemini_omni_flash.sql`
6. `0006_expand_kie_models.sql`
7. `0007_generation_trash_bin.sql`
8. `0008_update_durations_15s.sql`

Create your first user under **Supabase → Authentication → Users → Add user** (first user is automatically assigned `role = 'admin'`).

### 4. Configure Cloudflare R2 Bucket (`makiflow-media`)
- **CORS Policy:** Allow `GET`, `PUT`, `HEAD` from `http://localhost:3000` (and your production domain), `AllowedHeaders: ["*"]`, `ExposeHeaders: ["ETag"]`.
- **Object Lifecycle Rules:**
  - `expire-generations-60d`: Prefix `generations/` → Delete after **60 days**
  - `expire-trash-7d`: Prefix `trash/` → Delete after **7 days**
  - `abort-incomplete-uploads`: Whole bucket → Abort incomplete multipart uploads after **1 day**

### 5. Run Development Server
```bash
npm run dev
```

---

## Deploying to Vercel

1. Push the repository to GitHub and import it in **Vercel**.
2. Add all variables from `.env.local` into **Vercel → Project Settings → Environment Variables**, setting `NEXT_PUBLIC_APP_URL` to your `https://your-app.vercel.app` domain.
3. Add your `https://your-app.vercel.app` URL to:
   - **Cloudflare R2 → `makiflow-media` → Settings → CORS `AllowedOrigins`**
   - **Supabase → Authentication → URL Configuration** (`Site URL` and `Redirect URLs` including `https://your-app.vercel.app/invite`)
4. Verify `/api/health` returns `200` with all integrations configured.
