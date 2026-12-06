-- Add 7-day Bin / Trash support for generations and Cloudflare R2 trash/ prefix

alter table public.generations
  add column if not exists deleted_at timestamptz,
  add column if not exists purge_after timestamptz;

create index if not exists idx_generations_project_trash
  on public.generations (project_id, deleted_at, created_at desc);

alter table public.media_assets
  drop constraint if exists media_assets_storage_prefix_check;

alter table public.media_assets
  add constraint media_assets_storage_prefix_check
  check (storage_prefix in ('generations', 'pinned', 'trash'));
