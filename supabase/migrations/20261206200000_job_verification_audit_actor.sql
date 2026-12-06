create or replace function public.sync_job_alert_publish_flags()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.is_published then new.published := true;
    else new.is_published := new.published;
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
    if tg_op = 'INSERT' or new.is_verified is distinct from old.is_verified or new.last_verified_at is distinct from old.last_verified_at then
      new.verified_at := coalesce(new.verified_at, now());
      new.last_verified_at := coalesce(new.last_verified_at, now());
      new.verified_by := auth.uid();
    elsif new.verified_at is null then
      new.verified_at := now();
    end if;
  end if;
  new.updated_at := now();
  return new;
end; $$;
