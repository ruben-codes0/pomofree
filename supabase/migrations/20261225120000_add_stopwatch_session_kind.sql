alter table public.pomodoro_sessions
  drop constraint if exists pomodoro_sessions_kind_check;

alter table public.pomodoro_sessions
  add constraint pomodoro_sessions_kind_check
  check (kind in ('focus', 'short', 'long', 'stopwatch'));
