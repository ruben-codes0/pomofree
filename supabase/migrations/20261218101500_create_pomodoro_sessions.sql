create table if not exists public.pomodoro_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('focus', 'short', 'long')),
  task text not null default '',
  started_at timestamptz not null,
  completed_at timestamptz not null,
  duration_seconds integer not null check (duration_seconds > 0),
  created_at timestamptz not null default now()
);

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
