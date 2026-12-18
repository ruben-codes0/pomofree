create table if not exists public.pomofree_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null,
  created_at timestamptz not null default now(),
  constraint pomofree_profiles_username_format_check
    check (username ~ '^[a-z0-9_-]{3,30}$'),
  constraint pomofree_profiles_reserved_username_check
    check (username not in (
      'admin', 'administrator', 'support', 'pomofree',
      'root', 'system', 'moderator', 'anonymous'
    )),
  constraint pomofree_profiles_username_key unique (username)
);

alter table public.pomofree_profiles enable row level security;

drop policy if exists "Anyone can check Pomofree usernames"
  on public.pomofree_profiles;
create policy "Anyone can check Pomofree usernames"
  on public.pomofree_profiles for select
  using (true);

drop policy if exists "Users can create their Pomofree profile"
  on public.pomofree_profiles;
create policy "Users can create their Pomofree profile"
  on public.pomofree_profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Users can update their Pomofree profile"
  on public.pomofree_profiles;
create policy "Users can update their Pomofree profile"
  on public.pomofree_profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

grant usage on schema public to anon, authenticated;
grant select on table public.pomofree_profiles to anon, authenticated;
grant insert, update on table public.pomofree_profiles to authenticated;
