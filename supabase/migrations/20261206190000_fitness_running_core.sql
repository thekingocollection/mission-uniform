-- Additive Phase 4 fitness and running data model.
create table if not exists public.running_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  started_at timestamptz not null,
  ended_at timestamptz not null,
  duration_seconds integer not null check (duration_seconds > 0),
  distance_meters numeric(12,2) not null check (distance_meters >= 0),
  source text not null default 'manual' check (source in ('manual','gps')),
  route_points jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  constraint running_sessions_valid_time check (ended_at > started_at),
  constraint running_sessions_route_array check (jsonb_typeof(route_points) = 'array')
);
create index if not exists running_sessions_user_started_idx
  on public.running_sessions(user_id, started_at desc);

create table if not exists public.fitness_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null,
  log_type text not null check (log_type in ('steps','workout')),
  exercise text,
  quantity integer not null check (quantity >= 0),
  unit text not null check (unit in ('steps','reps','seconds')),
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  source text not null default 'manual' check (source in ('manual','device')),
  notes text,
  created_at timestamptz not null default now(),
  constraint fitness_logs_type_shape check (
    (log_type = 'steps' and unit = 'steps' and exercise is null) or
    (log_type = 'workout' and unit in ('reps','seconds') and exercise is not null and char_length(btrim(exercise)) between 2 and 80)
  )
);
create unique index if not exists fitness_logs_one_steps_per_day_idx
  on public.fitness_logs(user_id, log_date)
  where log_type = 'steps';
create index if not exists fitness_logs_user_date_idx
  on public.fitness_logs(user_id, log_date desc, log_type);

alter table public.running_sessions enable row level security;
alter table public.fitness_logs enable row level security;

drop policy if exists running_sessions_select_own on public.running_sessions;
create policy running_sessions_select_own on public.running_sessions
for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists running_sessions_insert_own on public.running_sessions;
create policy running_sessions_insert_own on public.running_sessions
for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists running_sessions_update_own on public.running_sessions;
create policy running_sessions_update_own on public.running_sessions
for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists running_sessions_delete_own on public.running_sessions;
create policy running_sessions_delete_own on public.running_sessions
for delete to authenticated using (user_id = (select auth.uid()));

drop policy if exists fitness_logs_select_own on public.fitness_logs;
create policy fitness_logs_select_own on public.fitness_logs
for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists fitness_logs_insert_own on public.fitness_logs;
create policy fitness_logs_insert_own on public.fitness_logs
for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists fitness_logs_update_own on public.fitness_logs;
create policy fitness_logs_update_own on public.fitness_logs
for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists fitness_logs_delete_own on public.fitness_logs;
create policy fitness_logs_delete_own on public.fitness_logs
for delete to authenticated using (user_id = (select auth.uid()));

grant select, insert, update, delete on public.running_sessions to authenticated;
grant select, insert, update, delete on public.fitness_logs to authenticated;
