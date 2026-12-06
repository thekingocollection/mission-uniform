create or replace function public.activate_student_premium_trial(p_user_id uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_trial public.student_premium_trials%rowtype; v_now timestamptz;
begin
  if p_user_id is null then raise exception 'Student account is required.'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text||':premium_trial',0));
  select * into v_trial from public.student_premium_trials where user_id=p_user_id for update;
  if found then
    return jsonb_build_object('activated',false,'already_used',true,'started_at',v_trial.started_at,'expires_at',v_trial.expires_at);
  end if;
  v_now:=clock_timestamp();
  insert into public.student_premium_trials(user_id,activated_at,started_at,expires_at)
  values(p_user_id,v_now,v_now,v_now+interval '180 minutes')
  returning * into v_trial;
  return jsonb_build_object('activated',true,'already_used',false,'started_at',v_trial.started_at,'expires_at',v_trial.expires_at);
end; $$;
