alter table public.pomodoro_sessions
  add column if not exists status text,
  add column if not exists category_id text,
  add column if not exists sync_id text;

alter table public.pomodoro_sessions
  alter column status set default 'complete';

update public.pomodoro_sessions
set status = 'complete'
where status is null;

alter table public.pomodoro_sessions
  alter column status set not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'pomodoro_sessions_status_check'
      and conrelid = 'public.pomodoro_sessions'::regclass
  ) then
    alter table public.pomodoro_sessions
      add constraint pomodoro_sessions_status_check
      check (status in ('complete', 'partial', 'live'));
  end if;
end $$;

create unique index if not exists pomodoro_sessions_user_sync_id_idx
  on public.pomodoro_sessions (user_id, sync_id)
  where sync_id is not null;

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.pomodoro_sessions to authenticated;

drop policy if exists "Users can update own Pomodoro sessions"
  on public.pomodoro_sessions;
create policy "Users can update own Pomodoro sessions"
  on public.pomodoro_sessions for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
