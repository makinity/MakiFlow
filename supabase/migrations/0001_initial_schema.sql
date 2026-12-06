-- MakiFlow Initial Database Schema
-- Aligns with Stage 5 & 6 ERD (snake_case, UUID primary keys)

create extension if not exists "pgcrypto";

-- Helper trigger function to keep updated_at current
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. profiles (extends auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text,
  avatar_url text,
  role text not null default 'editor' check (role in ('admin', 'editor')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Auto-create profile when a new auth user signs up or is invited
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  user_count integer;
  assigned_role text;
begin
  select count(*) into user_count from public.profiles;
  if user_count = 0 then
    assigned_role := 'admin';
  else
    assigned_role := coalesce(new.raw_user_meta_data->>'role', 'editor');
    if assigned_role not in ('admin', 'editor') then
      assigned_role := 'editor';
    end if;
  end if;

  insert into public.profiles (id, email, full_name, avatar_url, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'avatar_url',
    assigned_role
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. projects
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references public.profiles(id) on delete restrict,
  title text not null,
  client_tag text,
  cover_asset_id uuid,
  status text not null default 'active' check (status in ('active', 'archived')),
  last_activity_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists idx_projects_active_activity
  on public.projects (last_activity_at desc)
  where deleted_at is null;

create index if not exists idx_projects_client_tag
  on public.projects (client_tag)
  where deleted_at is null;

create trigger trg_projects_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();

-- 3. ai_models
create table if not exists public.ai_models (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  display_name text not null,
  provider text not null,
  category text not null check (category in ('image', 'video', 'lip_sync')),
  kie_model_id text not null,
  supports_start_frame boolean not null default false,
  supports_end_frame boolean not null default false,
  supports_ingredients boolean not null default false,
  supports_audio_vo boolean not null default false,
  max_audio_seconds integer,
  allowed_aspect_ratios jsonb not null default '["16:9","9:16","1:1"]'::jsonb,
  allowed_durations jsonb not null default '[]'::jsonb,
  default_params jsonb not null default '{}'::jsonb,
  is_enabled boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_ai_models_updated_at
  before update on public.ai_models
  for each row execute function public.set_updated_at();

-- 4. media_assets
create table if not exists public.media_assets (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  uploaded_by uuid not null references public.profiles(id) on delete restrict,
  r2_key text not null unique,
  storage_prefix text not null check (storage_prefix in ('generations', 'pinned')),
  asset_type text not null check (asset_type in ('image', 'video', 'audio')),
  source_type text not null check (
    source_type in ('upload_ingredient', 'upload_vo', 'extracted_frame', 'ai_generated')
  ),
  file_name text not null,
  mime_type text not null,
  file_size_bytes bigint not null check (file_size_bytes >= 0),
  duration_seconds double precision,
  width integer,
  height integer,
  is_pinned boolean not null default false,
  expires_at timestamptz,
  is_expired boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_media_assets_project
  on public.media_assets (project_id, created_at desc);

create index if not exists idx_media_assets_expiry
  on public.media_assets (expires_at)
  where is_pinned = false and is_expired = false;

-- Add cover FK on projects now that media_assets exists
alter table public.projects
  drop constraint if exists fk_projects_cover_asset;
alter table public.projects
  add constraint fk_projects_cover_asset
  foreign key (cover_asset_id) references public.media_assets(id) on delete set null;

-- 5. generations
create table if not exists public.generations (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete restrict,
  model_id uuid not null references public.ai_models(id) on delete restrict,
  batch_id uuid,
  mode text not null check (
    mode in ('create_image', 'frames_to_video', 'ingredients', 'voiceover_sync')
  ),
  prompt text not null default '',
  params jsonb not null default '{}'::jsonb,
  start_frame_asset_id uuid references public.media_assets(id) on delete set null,
  end_frame_asset_id uuid references public.media_assets(id) on delete set null,
  source_video_asset_id uuid references public.media_assets(id) on delete set null,
  audio_asset_id uuid references public.media_assets(id) on delete set null,
  output_asset_id uuid references public.media_assets(id) on delete set null,
  kie_task_id text unique,
  status text not null default 'queued' check (
    status in ('queued', 'processing', 'completed', 'failed')
  ),
  credits_used double precision,
  error_message text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists idx_generations_project_created
  on public.generations (project_id, created_at desc);

create index if not exists idx_generations_status
  on public.generations (status)
  where status in ('queued', 'processing');

-- 6. generation_ingredients
create table if not exists public.generation_ingredients (
  id uuid primary key default gen_random_uuid(),
  generation_id uuid not null references public.generations(id) on delete cascade,
  asset_id uuid not null references public.media_assets(id) on delete cascade,
  sort_order integer not null default 0,
  unique (generation_id, asset_id)
);

-- Enable Supabase Realtime for live Flow skeleton -> finished media updates
alter publication supabase_realtime add table public.generations;
