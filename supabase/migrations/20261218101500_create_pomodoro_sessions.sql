create table if not exists public.pomodoro_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('focus', 'short', 'long')),
  task text not null default '',
  started_at timestamptz not null,
  completed_at timestamptz not null,
  duration_seconds integer not null check (duration_seconds > 0),
  status text not null default 'complete' check (status in ('complete', 'partial', 'live')),
  category_id text,
  sync_id text,
  created_at timestamptz not null default now()
);

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.pomodoro_sessions to authenticated;

create unique index if not exists pomodoro_sessions_user_sync_id_idx
  on public.pomodoro_sessions (user_id, sync_id)
  where sync_id is not null;

alter table public.pomodoro_sessions enable row level security;

create policy "Users can read own Pomodoro sessions"
  on public.pomodoro_sessions for select
  using (auth.uid() = user_id);

create policy "Users can create own Pomodoro sessions"
  on public.pomodoro_sessions for insert
  with check (auth.uid() = user_id);

create policy "Users can delete own Pomodoro sessions"
  on public.pomodoro_sessions for delete
  using (auth.uid() = user_id);

create policy "Users can update own Pomodoro sessions"
  on public.pomodoro_sessions for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
