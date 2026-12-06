create or replace function public.finalize_mock_test_attempt(
  p_attempt_id uuid,
  p_user_id uuid,
  p_test_id uuid,
  p_answers jsonb,
  p_score numeric,
  p_correct_count integer,
  p_wrong_count integer,
  p_skipped_count integer,
  p_total_questions integer,
  p_bypass_daily_limit boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_attempt public.test_attempts%rowtype;
  v_day_start timestamptz;
  v_day_end timestamptz;
  v_usage integer;
begin
  if p_answers is null or jsonb_typeof(p_answers) <> 'object'
     or p_score is null or p_correct_count < 0 or p_wrong_count < 0
     or p_skipped_count < 0 or p_total_questions < 1
     or p_correct_count + p_wrong_count + p_skipped_count <> p_total_questions then
    raise exception 'Invalid test result payload.';
  end if;

  v_day_start := date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
  v_day_end := v_day_start + interval '1 day';

  perform pg_advisory_xact_lock(
    hashtextextended(p_user_id::text || ':' || (v_day_start at time zone 'Asia/Kolkata')::date::text, 0)
  );

  select * into v_attempt
  from public.test_attempts
  where id = p_attempt_id and user_id = p_user_id and test_id = p_test_id
  for update;

  if not found then raise exception 'Attempt not found.'; end if;

  -- Repeated submit requests for the same attempt return its original result
  -- and never consume another daily submission.
  if v_attempt.is_submitted then
    return jsonb_build_object('already_submitted', true, 'attempt', to_jsonb(v_attempt));
  end if;

  if not coalesce(p_bypass_daily_limit, false) then
    select count(*) into v_usage
    from public.test_attempts
    where user_id = p_user_id
      and is_submitted = true
      and submitted_at >= v_day_start
      and submitted_at < v_day_end;

    if v_usage >= 2 then
      raise exception using errcode = 'P0001', message = 'DAILY_LIMIT_REACHED';
    end if;
  end if;

  update public.test_attempts
  set answers = p_answers,
      score = p_score,
      correct_count = p_correct_count,
      wrong_count = p_wrong_count,
      skipped_count = p_skipped_count,
      total_questions = p_total_questions,
      submitted_at = clock_timestamp(),
      is_submitted = true
  where id = p_attempt_id
  returning * into v_attempt;

  return jsonb_build_object('already_submitted', false, 'attempt', to_jsonb(v_attempt));
end;
$$;

revoke all on function public.finalize_mock_test_attempt(uuid,uuid,uuid,jsonb,numeric,integer,integer,integer,integer,boolean) from public, anon, authenticated;
grant execute on function public.finalize_mock_test_attempt(uuid,uuid,uuid,jsonb,numeric,integer,integer,integer,integer,boolean) to service_role;
