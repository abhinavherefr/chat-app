-- ============================================
-- Friends Chat App - Supabase Schema
-- Run this in your Supabase SQL Editor
-- ============================================

-- Enable required extensions
create extension if not exists "uuid-ossp";

-- ============================================
-- PROFILES TABLE
-- ============================================
create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  username text unique not null,
  display_name text not null,
  avatar_url text,
  status text default 'offline' check (status in ('online', 'away', 'offline')),
  last_seen timestamptz default now(),
  bio text,
  created_at timestamptz default now()
);

alter table public.profiles enable row level security;

create policy "Profiles are viewable by authenticated users"
  on public.profiles for select
  using (auth.role() = 'authenticated');

create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, username, display_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'avatar_url'
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================
-- ROOMS TABLE
-- ============================================
create table public.rooms (
  id uuid default uuid_generate_v4() primary key,
  name text not null,
  description text,
  avatar_url text,
  created_by uuid references public.profiles(id),
  created_at timestamptz default now()
);

alter table public.rooms enable row level security;

create policy "Rooms viewable by members"
  on public.rooms for select
  using (
    exists (
      select 1 from public.room_members
      where room_id = rooms.id and user_id = auth.uid()
    )
  );

create policy "Authenticated users can create rooms"
  on public.rooms for insert
  with check (auth.role() = 'authenticated');

-- ============================================
-- ROOM MEMBERS TABLE
-- ============================================
create table public.room_members (
  id uuid default uuid_generate_v4() primary key,
  room_id uuid references public.rooms(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  joined_at timestamptz default now(),
  unique(room_id, user_id)
);

alter table public.room_members enable row level security;

create policy "Members can view room membership"
  on public.room_members for select
  using (auth.role() = 'authenticated');

create policy "Users can join rooms"
  on public.room_members for insert
  with check (auth.role() = 'authenticated');

-- ============================================
-- MESSAGES TABLE
-- ============================================
create table public.messages (
  id uuid default uuid_generate_v4() primary key,
  room_id uuid references public.rooms(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete cascade not null,
  content text,
  message_type text default 'text' check (message_type in ('text', 'image', 'file', 'audio', 'system')),
  file_url text,
  file_name text,
  file_size bigint,
  reply_to_id uuid references public.messages(id),
  is_edited boolean default false,
  is_pinned boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public.messages enable row level security;

create policy "Messages viewable by room members"
  on public.messages for select
  using (
    exists (
      select 1 from public.room_members
      where room_id = messages.room_id and user_id = auth.uid()
    )
  );

create policy "Room members can insert messages"
  on public.messages for insert
  with check (
    auth.uid() = user_id and
    exists (
      select 1 from public.room_members
      where room_id = messages.room_id and user_id = auth.uid()
    )
  );

create policy "Users can update their own messages"
  on public.messages for update
  using (auth.uid() = user_id);

create policy "Users can delete their own messages"
  on public.messages for delete
  using (auth.uid() = user_id);

-- Admin can pin messages
create policy "Room members can pin messages"
  on public.messages for update
  using (
    exists (
      select 1 from public.room_members
      where room_id = messages.room_id and user_id = auth.uid()
    )
  );

-- ============================================
-- REACTIONS TABLE
-- ============================================
create table public.reactions (
  id uuid default uuid_generate_v4() primary key,
  message_id uuid references public.messages(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete cascade not null,
  emoji text not null,
  created_at timestamptz default now(),
  unique(message_id, user_id, emoji)
);

alter table public.reactions enable row level security;

create policy "Reactions viewable by authenticated users"
  on public.reactions for select
  using (auth.role() = 'authenticated');

create policy "Users can add reactions"
  on public.reactions for insert
  with check (auth.uid() = user_id);

create policy "Users can remove their own reactions"
  on public.reactions for delete
  using (auth.uid() = user_id);

-- ============================================
-- READ RECEIPTS TABLE
-- ============================================
create table public.read_receipts (
  id uuid default uuid_generate_v4() primary key,
  message_id uuid references public.messages(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete cascade not null,
  read_at timestamptz default now(),
  unique(message_id, user_id)
);

alter table public.read_receipts enable row level security;

create policy "Read receipts viewable by authenticated"
  on public.read_receipts for select
  using (auth.role() = 'authenticated');

create policy "Users can mark messages as read"
  on public.read_receipts for insert
  with check (auth.uid() = user_id);

-- ============================================
-- TYPING INDICATORS TABLE
-- ============================================
create table public.typing_indicators (
  id uuid default uuid_generate_v4() primary key,
  room_id uuid references public.rooms(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete cascade not null,
  updated_at timestamptz default now(),
  unique(room_id, user_id)
);

alter table public.typing_indicators enable row level security;

create policy "Typing indicators viewable by authenticated"
  on public.typing_indicators for select
  using (auth.role() = 'authenticated');

create policy "Users can manage their typing status"
  on public.typing_indicators for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ============================================
-- STORAGE BUCKETS
-- ============================================
insert into storage.buckets (id, name, public) values ('chat-files', 'chat-files', true);
insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true);

create policy "Avatar images are publicly accessible"
  on storage.objects for select
  using (bucket_id = 'avatars');

create policy "Authenticated users can upload avatars"
  on storage.objects for insert
  with check (bucket_id = 'avatars' and auth.role() = 'authenticated');

create policy "Chat files are publicly accessible"
  on storage.objects for select
  using (bucket_id = 'chat-files');

create policy "Authenticated users can upload chat files"
  on storage.objects for insert
  with check (bucket_id = 'chat-files' and auth.role() = 'authenticated');

-- ============================================
-- REALTIME
-- ============================================
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.reactions;
alter publication supabase_realtime add table public.typing_indicators;
alter publication supabase_realtime add table public.profiles;
alter publication supabase_realtime add table public.read_receipts;
