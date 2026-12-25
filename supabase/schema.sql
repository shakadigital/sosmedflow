-- SosmedFlow Studio — Supabase Schema & Storage Setup
-- Jalankan SQL ini di Supabase Dashboard -> SQL Editor

-- 1. Tabel Channels
create table if not exists public.channels (
  id text primary key,
  name text not null,
  handle text not null,
  platform text not null default 'tiktok',
  bio text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 2. Tabel Posts (Antrian Konten & Hasil Render Server)
create table if not exists public.posts (
  id text primary key,
  title text not null,
  channel_id text references public.channels(id) on delete set null,
  platform text not null default 'tiktok',
  format text not null default 'Video 9:16',
  duration text not null default '0:45',
  size_label text not null default 'Baru',
  views integer not null default 0,
  likes integer not null default 0,
  comments integer not null default 0,
  cover_style text not null default '#1f2937',
  caption text not null default '',
  hashtags text not null default '',
  media_url text not null default '',
  vo_url text not null default '',
  scheduled_at text not null default '',
  status text not null default 'draft',
  action_request text not null default 'need_review',
  webhook_sent_at text,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_posts_channel_id on public.posts(channel_id);
create index if not exists idx_posts_updated_at on public.posts(updated_at desc);

-- 3. Aktifkan RLS & Grant Data API
alter table public.channels enable row level security;
alter table public.posts enable row level security;

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.channels to anon, authenticated;
grant select, insert, update, delete on public.posts to anon, authenticated;

-- Kebijakan akses Studio Personal (Wajib Login Supabase Auth — 1 akun pemilik)
-- Catatan: Buat 1 user di Supabase Dashboard -> Authentication -> Users, lalu matikan "Enable Signups" agar publik tidak bisa mendaftar.
drop policy if exists "Studio channels full access" on public.channels;
create policy "Studio channels full access"
  on public.channels for all
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Studio posts full access" on public.posts;
create policy "Studio posts full access"
  on public.posts for all
  to authenticated
  using (true)
  with check (true);

-- 4. Storage Bucket untuk Video MP4 & Audio VO (Public Read agar bisa diputar di HP/Laptop, Write hanya Authenticated)
insert into storage.buckets (id, name, public)
values ('sosmedflow-media', 'sosmedflow-media', true)
on conflict (id) do update set public = true;

drop policy if exists "SosmedFlow media public read" on storage.objects;
create policy "SosmedFlow media public read"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'sosmedflow-media');

drop policy if exists "SosmedFlow media insert" on storage.objects;
create policy "SosmedFlow media insert"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'sosmedflow-media');

drop policy if exists "SosmedFlow media update" on storage.objects;
create policy "SosmedFlow media update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'sosmedflow-media')
  with check (bucket_id = 'sosmedflow-media');

drop policy if exists "SosmedFlow media delete" on storage.objects;
create policy "SosmedFlow media delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'sosmedflow-media');
