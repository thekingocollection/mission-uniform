alter table public.job_alerts
  add column if not exists category_eligibility jsonb not null default '{}'::jsonb;
alter table public.job_alerts
  add constraint job_alerts_category_eligibility_object
  check (jsonb_typeof(category_eligibility) = 'object');
