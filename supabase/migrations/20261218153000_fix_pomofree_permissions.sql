grant usage on schema public to anon, authenticated;

grant select, insert, update, delete
  on table public.pomodoro_sessions
  to authenticated;

grant select
  on table public.pomofree_profiles
  to anon, authenticated;

grant insert, update
  on table public.pomofree_profiles
  to authenticated;

update public.pomodoro_sessions
set sync_id = completed_at::text
where sync_id is null;

alter table public.pomodoro_sessions
  alter column sync_id set not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'pomodoro_sessions_user_sync_id_key'
      and conrelid = 'public.pomodoro_sessions'::regclass
  ) then
    delete from public.pomodoro_sessions duplicate
    where duplicate.ctid in (
      select duplicate_row.ctid
      from (
        select ctid,
          row_number() over (
            partition by user_id, sync_id
            order by completed_at desc, created_at desc
          ) as duplicate_number
        from public.pomodoro_sessions
      ) duplicate_row
      where duplicate_row.duplicate_number > 1
    );

    alter table public.pomodoro_sessions
      add constraint pomodoro_sessions_user_sync_id_key
      unique (user_id, sync_id);
  end if;
end $$;

alter table public.pomodoro_sessions enable row level security;
alter table public.pomofree_profiles enable row level security;

drop policy if exists "Users can read own Pomodoro sessions"
  on public.pomodoro_sessions;
create policy "Users can read own Pomodoro sessions"
  on public.pomodoro_sessions for select
  using (auth.uid() = user_id);

drop policy if exists "Users can create own Pomodoro sessions"
  on public.pomodoro_sessions;
create policy "Users can create own Pomodoro sessions"
  on public.pomodoro_sessions for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own Pomodoro sessions"
  on public.pomodoro_sessions;
create policy "Users can update own Pomodoro sessions"
  on public.pomodoro_sessions for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own Pomodoro sessions"
  on public.pomodoro_sessions;
create policy "Users can delete own Pomodoro sessions"
  on public.pomodoro_sessions for delete
  using (auth.uid() = user_id);
