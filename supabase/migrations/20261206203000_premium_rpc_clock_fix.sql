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

create or replace function public.activate_platform_subscription_from_payment(p_order_id text,p_payment_id text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_payment public.platform_payments%rowtype; v_subscription public.platform_subscriptions%rowtype; v_now timestamptz;
begin
  if p_order_id is null or p_payment_id is null then raise exception 'Payment identifiers are required.'; end if;
  select * into v_payment from public.platform_payments where razorpay_order_id=p_order_id for update;
  if not found then raise exception 'Platform payment order not found.'; end if;
  if v_payment.amount_paise<>2900 or v_payment.currency<>'INR' then raise exception 'Payment amount or currency mismatch.'; end if;
  if v_payment.status='refunded' then raise exception 'This payment has been refunded.'; end if;
  if v_payment.status='captured' then
    select * into v_subscription from public.platform_subscriptions where payment_id=v_payment.id;
    if found then return jsonb_build_object('success',true,'already_activated',true,'subscription',to_jsonb(v_subscription)); end if;
  end if;
  v_now:=clock_timestamp();
  update public.platform_subscriptions set status='expired',updated_at=v_now
  where user_id=v_payment.user_id and status='active' and expires_at<=v_now;
  if exists(select 1 from public.platform_subscriptions where user_id=v_payment.user_id and status='active' and expires_at>v_now) then
    raise exception 'An active Premium subscription already exists.';
  end if;
  update public.platform_payments set status='captured',razorpay_payment_id=p_payment_id,paid_at=coalesce(paid_at,v_now),failure_reason=null
  where id=v_payment.id;
  insert into public.platform_subscriptions(user_id,plan_code,amount_paise,currency,status,started_at,expires_at,payment_id)
  values(v_payment.user_id,'premium_90d',2900,'INR','active',v_now,v_now+interval '90 days',v_payment.id)
  returning * into v_subscription;
  return jsonb_build_object('success',true,'already_activated',false,'subscription',to_jsonb(v_subscription));
end; $$;
