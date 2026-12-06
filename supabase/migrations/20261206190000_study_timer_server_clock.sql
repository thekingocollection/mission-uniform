-- Make the study timer authoritative on the database clock.
create or replace function public.enforce_study_session_timer()
returns trigger
language plpgsql
set search_path = public
as $$
declare elapsed_seconds integer;
begin
  if tg_op = 'INSERT' then
    new.started_at := clock_timestamp();
    new.last_resumed_at := new.started_at;
    new.ended_at := null;
    new.accumulated_seconds := 0;
    new.status := 'active';
    return new;
  end if;

  if new.user_id is distinct from old.user_id
     or new.started_at is distinct from old.started_at then
    raise exception 'Study session ownership and start time cannot be changed.';
  end if;

  if old.status in ('completed','abandoned') then
    raise exception 'A finished study session cannot be changed.';
  end if;

  if new.status = old.status then
    new.accumulated_seconds := old.accumulated_seconds;
    new.last_resumed_at := old.last_resumed_at;
    new.ended_at := old.ended_at;
    return new;
  end if;

  if old.status = 'active' and new.status = 'paused' then
    elapsed_seconds := greatest(0, floor(extract(epoch from (clock_timestamp() - old.last_resumed_at)))::integer);
    new.accumulated_seconds := old.accumulated_seconds + elapsed_seconds;
    new.last_resumed_at := old.last_resumed_at;
    new.ended_at := null;
    return new;
  end if;

  if old.status = 'paused' and new.status = 'active' then
    new.accumulated_seconds := old.accumulated_seconds;
    new.last_resumed_at := clock_timestamp();
    new.ended_at := null;
    return new;
  end if;

  if old.status in ('active','paused') and new.status = 'completed' then
    if old.status = 'active' then
      elapsed_seconds := greatest(0, floor(extract(epoch from (clock_timestamp() - old.last_resumed_at)))::integer);
      new.accumulated_seconds := old.accumulated_seconds + elapsed_seconds;
    else
      new.accumulated_seconds := old.accumulated_seconds;
    end if;
    new.last_resumed_at := old.last_resumed_at;
    new.ended_at := clock_timestamp();
    return new;
  end if;

  raise exception 'Invalid study session state transition.';
end;
$$;

drop trigger if exists study_sessions_enforce_timer on public.study_sessions;
create trigger study_sessions_enforce_timer
before insert or update on public.study_sessions
for each row execute function public.enforce_study_session_timer();
