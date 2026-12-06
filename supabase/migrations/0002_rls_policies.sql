-- MakiFlow Row Level Security (RLS) Policies
-- Internal workspace model: active admins and editors collaborate on workspace projects.

create or replace function public.is_active_member()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and is_active = true
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
      and is_active = true
  );
$$;

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.ai_models enable row level security;
alter table public.media_assets enable row level security;
alter table public.generations enable row level security;
alter table public.generation_ingredients enable row level security;

-- profiles
create policy "Active members can view profiles"
  on public.profiles for select
  using (public.is_active_member());

create policy "Users can update own basic profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Admins can manage all profiles"
  on public.profiles for all
  using (public.is_admin())
  with check (public.is_admin());

-- projects
create policy "Active members can view non-deleted projects"
  on public.projects for select
  using (public.is_active_member() and deleted_at is null);

create policy "Active members can create projects"
  on public.projects for insert
  with check (public.is_active_member() and created_by = auth.uid());

create policy "Active members can update active projects"
  on public.projects for update
  using (public.is_active_member() and deleted_at is null)
  with check (public.is_active_member());

create policy "Creators or admins can delete projects"
  on public.projects for delete
  using (public.is_admin() or created_by = auth.uid());

-- ai_models
create policy "Active members can view enabled models"
  on public.ai_models for select
  using (public.is_active_member() and (is_enabled = true or public.is_admin()));

create policy "Admins can manage ai_models"
  on public.ai_models for all
  using (public.is_admin())
  with check (public.is_admin());

-- media_assets
create policy "Active members can view media assets"
  on public.media_assets for select
  using (public.is_active_member());

create policy "Active members can insert media assets"
  on public.media_assets for insert
  with check (public.is_active_member() and uploaded_by = auth.uid());

create policy "Active members can update media assets"
  on public.media_assets for update
  using (public.is_active_member())
  with check (public.is_active_member());

create policy "Uploaders or admins can delete media assets"
  on public.media_assets for delete
  using (public.is_admin() or uploaded_by = auth.uid());

-- generations
create policy "Active members can view generations"
  on public.generations for select
  using (public.is_active_member());

create policy "Active members can create generations"
  on public.generations for insert
  with check (public.is_active_member() and user_id = auth.uid());

create policy "Active members can update generations"
  on public.generations for update
  using (public.is_active_member())
  with check (public.is_active_member());

-- generation_ingredients
create policy "Active members can view generation ingredients"
  on public.generation_ingredients for select
  using (public.is_active_member());

create policy "Active members can insert generation ingredients"
  on public.generation_ingredients for insert
  with check (public.is_active_member());
