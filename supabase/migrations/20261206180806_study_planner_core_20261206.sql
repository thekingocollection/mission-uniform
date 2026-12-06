-- Additive Phase 3 study planner schema. Existing exam tables are untouched.
create table if not exists public.study_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  title text not null check (char_length(btrim(title)) between 2 and 140),
  description text,
  task_date date not null,
  start_time time,
  end_time time,
  target_minutes integer not null default 30 check (target_minutes between 1 and 1440),
  task_type text not null default 'study' check (task_type in ('study','revision','practice','break')),
  status text not null default 'pending' check (status in ('pending','completed','cancelled')),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint study_tasks_valid_time_range check (
    (start_time is null and end_time is null) or
    (start_time is not null and end_time is not null and end_time > start_time)
  )
);

create index if not exists study_tasks_user_date_idx
  on public.study_tasks(user_id, task_date, start_time);
create index if not exists study_tasks_user_status_idx
  on public.study_tasks(user_id, status, task_date);

create or replace function public.prevent_study_task_overlap()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  new_start timestamptz;
  new_end timestamptz;
begin
  if new.status = 'cancelled' or new.start_time is null then
    return new;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));
  new_start := (new.task_date + new.start_time) at time zone 'Asia/Kolkata';
  new_end := (new.task_date + new.end_time) at time zone 'Asia/Kolkata';

  if exists (
    select 1
    from public.study_tasks t
    where t.user_id = new.user_id
      and t.task_date = new.task_date
      and t.status <> 'cancelled'
      and t.id is distinct from new.id
      and t.start_time is not null
      and tstzrange(
        (t.task_date + t.start_time) at time zone 'Asia/Kolkata',
        (t.task_date + t.end_time) at time zone 'Asia/Kolkata',
        '[)'
      ) && tstzrange(new_start, new_end, '[)')
  ) then
    raise exception 'This study task overlaps another scheduled task.'
      using errcode = '23P01';
  end if;
  return new;
end;
$$;

drop trigger if exists study_tasks_prevent_overlap on public.study_tasks;
create trigger study_tasks_prevent_overlap
before insert or update of user_id, task_date, start_time, end_time, status
on public.study_tasks
for each row execute function public.prevent_study_task_overlap();

create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  task_id uuid references public.study_tasks(id) on delete set null,
  subject_id uuid references public.subjects(id) on delete set null,
  title text not null check (char_length(btrim(title)) between 2 and 140),
  started_at timestamptz not null default now(),
  last_resumed_at timestamptz not null default now(),
  ended_at timestamptz,
  accumulated_seconds integer not null default 0 check (accumulated_seconds >= 0),
  status text not null default 'active' check (status in ('active','paused','completed','abandoned')),
  created_at timestamptz not null default now(),
  constraint study_sessions_end_state check (
    (status in ('active','paused') and ended_at is null) or
    (status in ('completed','abandoned') and ended_at is not null)
  )
);

create index if not exists study_sessions_user_started_idx
  on public.study_sessions(user_id, started_at desc);
create unique index if not exists study_sessions_one_open_per_user_idx
  on public.study_sessions(user_id)
  where status in ('active','paused');

create table if not exists public.study_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  task_id uuid references public.study_tasks(id) on delete set null,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  content text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists study_notes_user_updated_idx
  on public.study_notes(user_id, updated_at desc);

create or replace function public.set_study_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists study_tasks_set_updated_at on public.study_tasks;
create trigger study_tasks_set_updated_at
before update on public.study_tasks
for each row execute function public.set_study_updated_at();

drop trigger if exists study_notes_set_updated_at on public.study_notes;
create trigger study_notes_set_updated_at
before update on public.study_notes
for each row execute function public.set_study_updated_at();

alter table public.study_tasks enable row level security;
alter table public.study_sessions enable row level security;
alter table public.study_notes enable row level security;

drop policy if exists study_tasks_select_own on public.study_tasks;
create policy study_tasks_select_own on public.study_tasks
for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists study_tasks_insert_own on public.study_tasks;
create policy study_tasks_insert_own on public.study_tasks
for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists study_tasks_update_own on public.study_tasks;
create policy study_tasks_update_own on public.study_tasks
for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists study_tasks_delete_own on public.study_tasks;
create policy study_tasks_delete_own on public.study_tasks
for delete to authenticated using (user_id = (select auth.uid()));

drop policy if exists study_sessions_select_own on public.study_sessions;
create policy study_sessions_select_own on public.study_sessions
for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists study_sessions_insert_own on public.study_sessions;
create policy study_sessions_insert_own on public.study_sessions
for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists study_sessions_update_own on public.study_sessions;
create policy study_sessions_update_own on public.study_sessions
for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists study_sessions_delete_own on public.study_sessions;
create policy study_sessions_delete_own on public.study_sessions
for delete to authenticated using (user_id = (select auth.uid()));

drop policy if exists study_notes_select_own on public.study_notes;
create policy study_notes_select_own on public.study_notes
for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists study_notes_insert_own on public.study_notes;
create policy study_notes_insert_own on public.study_notes
for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists study_notes_update_own on public.study_notes;
create policy study_notes_update_own on public.study_notes
for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists study_notes_delete_own on public.study_notes;
create policy study_notes_delete_own on public.study_notes
for delete to authenticated using (user_id = (select auth.uid()));

grant select, insert, update, delete on public.study_tasks to authenticated;
grant select, insert, update, delete on public.study_sessions to authenticated;
grant select, insert, update, delete on public.study_notes to authenticated;
