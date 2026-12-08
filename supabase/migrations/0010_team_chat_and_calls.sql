-- MakiFlow Team Chat, Project Sharing, GIPHY Stickers, and Jitsi Call Sessions

-- 1. chat_channels (shared #Team Studio channel + 1-on-1 DMs)
create table if not exists public.chat_channels (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('team', 'dm')),
  slug text unique,
  dm_key text unique,
  name text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_chat_channels_updated_at
  before update on public.chat_channels
  for each row execute function public.set_updated_at();

-- Seed default shared #Team Studio channel
insert into public.chat_channels (kind, slug, name)
values ('team', 'team-studio', 'Team Studio')
on conflict (slug) do nothing;

-- 2. chat_channel_members
create table if not exists public.chat_channel_members (
  channel_id uuid not null references public.chat_channels(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  last_read_at timestamptz not null default now(),
  joined_at timestamptz not null default now(),
  primary key (channel_id, user_id)
);

create index if not exists idx_chat_channel_members_user
  on public.chat_channel_members (user_id, channel_id);

-- 3. chat_calls (Jitsi / JaaS audio & video calls)
create table if not exists public.chat_calls (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references public.chat_channels(id) on delete cascade,
  initiator_id uuid not null references public.profiles(id) on delete cascade,
  call_type text not null default 'video' check (call_type in ('audio', 'video')),
  room_name text not null unique,
  status text not null default 'ringing' check (status in ('ringing', 'active', 'ended', 'missed', 'declined')),
  active_participant_ids uuid[] not null default '{}',
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_chat_calls_channel_status
  on public.chat_calls (channel_id, status, created_at desc);

-- 4. chat_messages
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references public.chat_channels(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  message_type text not null default 'text' check (message_type in ('text', 'project', 'giphy', 'call_log')),
  body text,
  project_id uuid references public.projects(id) on delete set null,
  giphy_data jsonb,
  call_id uuid references public.chat_calls(id) on delete set null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists idx_chat_messages_channel_created
  on public.chat_messages (channel_id, created_at desc)
  where deleted_at is null;

-- Helper to check channel access safely without recursive RLS
create or replace function public.can_access_chat_channel(target_channel_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.chat_channels c
    where c.id = target_channel_id
      and public.is_active_member()
      and (
        c.kind = 'team'
        or exists (
          select 1
          from public.chat_channel_members m
          where m.channel_id = c.id
            and m.user_id = auth.uid()
        )
      )
  );
$$;

-- Enable RLS
alter table public.chat_channels enable row level security;
alter table public.chat_channel_members enable row level security;
alter table public.chat_calls enable row level security;
alter table public.chat_messages enable row level security;

-- chat_channels policies
create policy "Members can view accessible chat channels"
  on public.chat_channels for select
  using (public.can_access_chat_channel(id));

create policy "Active members can create DM channels"
  on public.chat_channels for insert
  with check (public.is_active_member() and kind = 'dm');

create policy "Members can update accessible chat channels"
  on public.chat_channels for update
  using (public.can_access_chat_channel(id))
  with check (public.can_access_chat_channel(id));

-- chat_channel_members policies
create policy "Members can view memberships in accessible channels"
  on public.chat_channel_members for select
  using (public.can_access_chat_channel(channel_id));

create policy "Active members can join accessible or DM channels"
  on public.chat_channel_members for insert
  with check (public.is_active_member());

create policy "Users can update own read cursor"
  on public.chat_channel_members for update
  using (public.is_active_member() and user_id = auth.uid())
  with check (public.is_active_member() and user_id = auth.uid());

-- chat_calls policies
create policy "Members can view calls in accessible channels"
  on public.chat_calls for select
  using (public.can_access_chat_channel(channel_id));

create policy "Members can create calls in accessible channels"
  on public.chat_calls for insert
  with check (public.can_access_chat_channel(channel_id) and initiator_id = auth.uid());

create policy "Members can update calls in accessible channels"
  on public.chat_calls for update
  using (public.can_access_chat_channel(channel_id))
  with check (public.can_access_chat_channel(channel_id));

-- chat_messages policies
create policy "Members can view messages in accessible channels"
  on public.chat_messages for select
  using (public.can_access_chat_channel(channel_id) and deleted_at is null);

create policy "Members can send messages in accessible channels"
  on public.chat_messages for insert
  with check (public.can_access_chat_channel(channel_id) and sender_id = auth.uid());

create policy "Senders or admins can soft-delete messages"
  on public.chat_messages for update
  using (public.is_admin() or sender_id = auth.uid())
  with check (public.is_active_member());

-- PostgREST grants
grant select, insert, update, delete on public.chat_channels to authenticated;
grant select, insert, update, delete on public.chat_channel_members to authenticated;
grant select, insert, update, delete on public.chat_calls to authenticated;
grant select, insert, update, delete on public.chat_messages to authenticated;

grant all privileges on public.chat_channels to service_role;
grant all privileges on public.chat_channel_members to service_role;
grant all privileges on public.chat_calls to service_role;
grant all privileges on public.chat_messages to service_role;

-- Enable Supabase Realtime for live chat & call ringing
do $$
begin
  alter publication supabase_realtime add table public.chat_messages;
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.chat_calls;
exception
  when duplicate_object then null;
end $$;
