-- Phase 5: extend the existing job_alerts table without replacing records.
alter table public.job_alerts
  add column if not exists department text,
  add column if not exists state text not null default 'Odisha',
  add column if not exists category text not null default 'State Government',
  add column if not exists posts_count integer,
  add column if not exists application_start_date date,
  add column if not exists age_min integer,
  add column if not exists age_max integer,
  add column if not exists age_relaxation text,
  add column if not exists salary_min numeric(12,2),
  add column if not exists salary_max numeric(12,2),
  add column if not exists fee_general numeric(10,2),
  add column if not exists fee_sc_st numeric(10,2),
  add column if not exists fee_obc numeric(10,2),
  add column if not exists notification_pdf_url text,
  add column if not exists official_source_url text,
  add column if not exists vacancy_status text not null default 'unknown',
  add column if not exists verified_by uuid references public.profiles(id) on delete set null,
  add column if not exists verified_at timestamptz,
  add column if not exists last_verified_at timestamptz,
  add column if not exists verification_notes text,
  add column if not exists updated_at timestamptz not null default now();

alter table public.job_alerts
  add constraint job_alerts_posts_nonnegative check (posts_count is null or posts_count >= 0),
  add constraint job_alerts_age_range_valid check (
    (age_min is null or age_min between 14 and 100) and
    (age_max is null or age_max between 14 and 100) and
    (age_min is null or age_max is null or age_max >= age_min)
  ),
  add constraint job_alerts_salary_range_valid check (
    (salary_min is null or salary_min >= 0) and
    (salary_max is null or salary_max >= 0) and
    (salary_min is null or salary_max is null or salary_max >= salary_min)
  ),
  add constraint job_alerts_fee_nonnegative check (
    (fee_general is null or fee_general >= 0) and
    (fee_sc_st is null or fee_sc_st >= 0) and
    (fee_obc is null or fee_obc >= 0)
  ),
  add constraint job_alerts_vacancy_status_valid check (
    vacancy_status in ('announced','coming_soon','open','closed','result_declared','unknown')
  ),
  add constraint job_alerts_notification_https check (
    notification_pdf_url is null or notification_pdf_url ~ '^https://'
  ),
  add constraint job_alerts_source_https check (
    official_source_url is null or official_source_url ~ '^https://'
  );

create index if not exists job_alerts_category_state_status_idx
  on public.job_alerts(category,state,vacancy_status);
create index if not exists job_alerts_verified_published_date_idx
  on public.job_alerts(is_verified,is_published,last_date);

create table if not exists public.job_bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  job_id uuid not null references public.job_alerts(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(user_id,job_id)
);
create index if not exists job_bookmarks_user_created_idx
  on public.job_bookmarks(user_id,created_at desc);
alter table public.job_bookmarks enable row level security;
drop policy if exists job_bookmarks_select_own on public.job_bookmarks;
create policy job_bookmarks_select_own on public.job_bookmarks for select to authenticated using (user_id=(select auth.uid()));
drop policy if exists job_bookmarks_insert_own on public.job_bookmarks;
create policy job_bookmarks_insert_own on public.job_bookmarks for insert to authenticated with check (user_id=(select auth.uid()));
drop policy if exists job_bookmarks_delete_own on public.job_bookmarks;
create policy job_bookmarks_delete_own on public.job_bookmarks for delete to authenticated using (user_id=(select auth.uid()));
grant select,insert,delete on public.job_bookmarks to authenticated;

create table if not exists public.job_updates (
  id uuid primary key default gen_random_uuid(),
  job_id uuid references public.job_alerts(id) on delete set null,
  update_type text not null check (update_type in ('notification','admit_card','result','correction','exam_date','other')),
  title text not null check (char_length(btrim(title)) between 3 and 180),
  details text,
  official_url text,
  notification_pdf_url text,
  is_verified boolean not null default false,
  is_published boolean not null default false,
  published_at timestamptz,
  verified_by uuid references public.profiles(id) on delete set null,
  verified_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint job_updates_official_https check (official_url is null or official_url ~ '^https://'),
  constraint job_updates_pdf_https check (notification_pdf_url is null or notification_pdf_url ~ '^https://')
);
create index if not exists job_updates_type_published_idx
  on public.job_updates(update_type,is_verified,is_published,published_at desc);
create index if not exists job_updates_job_created_idx
  on public.job_updates(job_id,created_at desc);
alter table public.job_updates enable row level security;
drop policy if exists job_updates_public_verified_read on public.job_updates;
create policy job_updates_public_verified_read on public.job_updates
for select to anon,authenticated using (is_verified=true and is_published=true);
drop policy if exists job_updates_admin_manage on public.job_updates;
create policy job_updates_admin_manage on public.job_updates
for all to authenticated using (
  exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role in ('staff_admin','super_admin'))
) with check (
  exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role in ('staff_admin','super_admin'))
);
grant select on public.job_updates to anon,authenticated;
grant insert,update,delete on public.job_updates to authenticated;

create table if not exists public.job_verification_history (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.job_alerts(id) on delete cascade,
  action text not null check (action in ('created','verified','unverified','published','unpublished','updated')),
  source_url text,
  notes text,
  snapshot jsonb not null default '{}'::jsonb,
  performed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint job_verification_source_https check (source_url is null or source_url ~ '^https://')
);
create index if not exists job_verification_history_job_created_idx
  on public.job_verification_history(job_id,created_at desc);
alter table public.job_verification_history enable row level security;
drop policy if exists job_verification_history_admin_read on public.job_verification_history;
create policy job_verification_history_admin_read on public.job_verification_history
for select to authenticated using (
  exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role in ('staff_admin','super_admin'))
);
drop policy if exists job_verification_history_admin_insert on public.job_verification_history;
create policy job_verification_history_admin_insert on public.job_verification_history
for insert to authenticated with check (
  exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role in ('staff_admin','super_admin'))
);
grant select,insert on public.job_verification_history to authenticated;

-- Keep the legacy published flag synchronized for older clients.
create or replace function public.sync_job_alert_publish_flags()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.published is distinct from old.published then
    new.is_published := new.published;
  elsif new.is_published is distinct from old.is_published then
    new.published := new.is_published;
  end if;
  if new.is_published and new.published_at is null then new.published_at := now(); end if;
  if new.is_verified then
    if new.verified_at is null then new.verified_at := now(); end if;
    if new.last_verified_at is null then new.last_verified_at := now(); end if;
    if new.verified_by is null then new.verified_by := auth.uid(); end if;
  end if;
  new.updated_at := now();
  return new;
end; $$;
drop trigger if exists job_alerts_sync_publish_flags on public.job_alerts;
create trigger job_alerts_sync_publish_flags
before insert or update on public.job_alerts
for each row execute function public.sync_job_alert_publish_flags();
