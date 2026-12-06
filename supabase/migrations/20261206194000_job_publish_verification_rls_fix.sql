create or replace function public.sync_job_alert_publish_flags()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.is_published then
      new.published := true;
    else
      new.is_published := new.published;
    end if;
  else
    if new.published is distinct from old.published then
      new.is_published := new.published;
    elsif new.is_published is distinct from old.is_published then
      new.published := new.is_published;
    end if;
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

drop policy if exists jobs_public_read on public.job_alerts;
drop policy if exists "published job alerts public read" on public.job_alerts;
create policy jobs_verified_published_public_read on public.job_alerts
for select to anon,authenticated using (is_published = true and is_verified = true);
