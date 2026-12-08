-- MakiFlow Shared Project Storyboard / Shot-Order Strip

create table if not exists public.project_storyboard_items (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  asset_id uuid not null references public.media_assets(id) on delete cascade,
  generation_id uuid references public.generations(id) on delete set null,
  sort_order integer not null default 0,
  added_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (project_id, asset_id)
);

create index if not exists idx_project_storyboard_order
  on public.project_storyboard_items (project_id, sort_order asc, created_at asc);

alter table public.project_storyboard_items enable row level security;

create policy "Active members can view storyboard items"
  on public.project_storyboard_items for select
  using (public.is_active_member());

create policy "Active members can insert storyboard items"
  on public.project_storyboard_items for insert
  with check (public.is_active_member());

create policy "Active members can update storyboard items"
  on public.project_storyboard_items for update
  using (public.is_active_member())
  with check (public.is_active_member());

create policy "Active members can delete storyboard items"
  on public.project_storyboard_items for delete
  using (public.is_active_member());

grant select, insert, update, delete on public.project_storyboard_items to authenticated;
grant all privileges on public.project_storyboard_items to service_role;

do $$
begin
  alter publication supabase_realtime add table public.project_storyboard_items;
exception
  when duplicate_object then null;
end $$;
